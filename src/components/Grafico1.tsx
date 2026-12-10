'use client';

import { useEffect, useMemo, useState } from "react";
import Highcharts from "highcharts";
import HighchartsReact from "highcharts-react-official";
import { financialService, type Financial } from "@/src/services/financialService";

interface Grafico1Props {
  ongId: string;
}

const monthNames = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

export default function Grafico1({ ongId }: Grafico1Props) {
  const [financials, setFinancials] = useState<Financial[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ongId) {
      setLoading(false);
      return;
    }

    async function loadData() {
      try {
        setLoading(true);
        const result = await financialService.list(ongId, 0, 100, {
          orderBy: "date",
          orderDir: "asc",
        });
        setFinancials(result.data);
      } catch (error) {
        console.error("Erro ao carregar gráfico financeiro", error);
        setFinancials([]);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [ongId]);

  // Categorias e valores saem do mesmo mapa, indexado pelo número do mês (0-11),
  // para que rótulos e barras fiquem alinhados e em ordem cronológica.
  const { categories, seriesData } = useMemo(() => {
    const monthsMap = new Map<number, number>();
    const currentYear = new Date().getFullYear();

    for (const item of financials) {
      const date = new Date(item.date);
      if (date.getFullYear() !== currentYear || item.status !== "confirmado") {
        continue;
      }

      const amount = Number(item.amount);
      if (Number.isNaN(amount)) {
        continue;
      }

      const month = date.getMonth();
      const currentAmount = monthsMap.get(month) ?? 0;
      monthsMap.set(
        month,
        currentAmount + (item.type === "receita" ? amount : -amount),
      );
    }

    const sorted = Array.from(monthsMap.entries()).sort((a, b) => a[0] - b[0]);

    return {
      categories: sorted.map(([month]) => monthNames[month]),
      seriesData: sorted.map(([, value]) => Number(value.toFixed(2))),
    };
  }, [financials]);

  const options: Highcharts.Options = {
    chart: {
      type: "column",
      backgroundColor: "transparent",
    },
    title: {
      text: "Fluxo financeiro da organização",
      style: { color: "var(--text)" },
    },
    xAxis: {
      categories: categories.length ? categories : monthNames.slice(0, 6),
      labels: { style: { color: "var(--text)" } },
      title: { text: "Mês", style: { color: "var(--muted)" } },
    },
    yAxis: {
      title: { text: "Saldo (R$)", style: { color: "var(--text)" } },
      labels: { style: { color: "var(--text)" } },
    },
    series: [
      {
        name: "Saldo mensal",
        type: "column",
        color: "#0F766E",
        data: seriesData.length ? seriesData : [0, 0, 0, 0, 0, 0],
        dataLabels: {
          enabled: true,
          style: { color: "var(--text)" },
          formatter: function () {
            return this.y ? `R$ ${this.y.toFixed(0)}` : "";
          },
        },
      },
    ],
    credits: { enabled: false },
    tooltip: {
      valuePrefix: "R$ ",
      pointFormat: "<span style=\"color:{point.color}\">\u25CF</span> {series.name}: <b>R$ {point.y:.2f}</b><br/>",
    },
  };

  if (loading) {
    return (
      <div className="h-72 flex items-center justify-center text-[var(--muted)]">
        Carregando gráfico...
      </div>
    );
  }

  if (!seriesData.length) {
    return (
      <div className="h-72 flex items-center justify-center text-[var(--muted)]">
        Sem dados financeiros suficientes para exibir o gráfico.
      </div>
    );
  }

  return <HighchartsReact highcharts={Highcharts} options={options} />;
}
