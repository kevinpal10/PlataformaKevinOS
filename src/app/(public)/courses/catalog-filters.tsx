"use client";

import { useCallback, useState, useTransition } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";

const LEVELS = [
  { value: "beginner", label: "Principiante" },
  { value: "intermediate", label: "Intermedio" },
  { value: "advanced", label: "Avanzado" },
];

const SORTS = [
  { value: "recent", label: "Más recientes" },
  { value: "bestselling", label: "Más vendidos" },
  { value: "top-rated", label: "Mejor valorados" },
  { value: "price-asc", label: "Precio: menor a mayor" },
  { value: "price-desc", label: "Precio: mayor a menor" },
];

const RATINGS = [
  { value: "4", label: "4 y más" },
  { value: "3", label: "3 y más" },
];

const PRICES = [
  { value: "all", label: "Gratis y de pago" },
  { value: "free", label: "Gratis" },
  { value: "paid", label: "De pago" },
];

export function CatalogFilters({
  categories,
}: {
  categories: { slug: string; name: string }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [, startTransition] = useTransition();

  const categoryItems = [
    { value: "all", label: "Todas las categorías" },
    ...categories.map((c) => ({ value: c.slug, label: c.name })),
  ];
  const levelItems = [{ value: "all", label: "Todos los niveles" }, ...LEVELS];
  const ratingItems = [{ value: "all", label: "Cualquier valoración" }, ...RATINGS];

  const setParam = useCallback(
    (key: string, value: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) params.set(key, value);
      else params.delete(key);
      params.delete("page");
      startTransition(() => router.push(`${pathname}?${params.toString()}`));
    },
    [pathname, router, searchParams]
  );

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
      <div className="sm:col-span-2 lg:col-span-2">
        <Label htmlFor="q" className="sr-only">
          Buscar cursos
        </Label>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setParam("q", q || null);
          }}
        >
          <Input
            id="q"
            placeholder="Buscar por título o descripción…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </form>
      </div>

      <Select
        items={categoryItems}
        value={searchParams.get("category") ?? "all"}
        onValueChange={(v) => setParam("category", v === "all" ? null : v)}
      >
        <SelectTrigger aria-label="Categoría">
          <SelectValue placeholder="Categoría" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todas las categorías</SelectItem>
          {categories.map((c) => (
            <SelectItem key={c.slug} value={c.slug}>
              {c.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        items={levelItems}
        value={searchParams.get("level") ?? "all"}
        onValueChange={(v) => setParam("level", v === "all" ? null : v)}
      >
        <SelectTrigger aria-label="Nivel">
          <SelectValue placeholder="Nivel" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos los niveles</SelectItem>
          {LEVELS.map((l) => (
            <SelectItem key={l.value} value={l.value}>
              {l.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        items={PRICES}
        value={searchParams.get("price") ?? "all"}
        onValueChange={(v) => setParam("price", v === "all" ? null : v)}
      >
        <SelectTrigger aria-label="Precio">
          <SelectValue placeholder="Precio" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Gratis y de pago</SelectItem>
          <SelectItem value="free">Gratis</SelectItem>
          <SelectItem value="paid">De pago</SelectItem>
        </SelectContent>
      </Select>

      <Select
        items={ratingItems}
        value={searchParams.get("minRating") ?? "all"}
        onValueChange={(v) => setParam("minRating", v === "all" ? null : v)}
      >
        <SelectTrigger aria-label="Valoración mínima">
          <SelectValue placeholder="Valoración" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Cualquier valoración</SelectItem>
          {RATINGS.map((r) => (
            <SelectItem key={r.value} value={r.value}>
              {r.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        items={SORTS}
        value={searchParams.get("sort") ?? "recent"}
        onValueChange={(v) => setParam("sort", v)}
      >
        <SelectTrigger aria-label="Ordenar por" className="lg:col-start-6">
          <SelectValue placeholder="Ordenar" />
        </SelectTrigger>
        <SelectContent>
          {SORTS.map((s) => (
            <SelectItem key={s.value} value={s.value}>
              {s.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
