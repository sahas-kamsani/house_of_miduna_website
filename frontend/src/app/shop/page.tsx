"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Filter, Search, X } from "lucide-react";
import ProductCard from "@/components/ProductCard";
import { apiFetch, trackEvent } from "@/lib/api";
import type { Category, Product } from "@/lib/types";

function ShopContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [facets, setFacets] = useState<{ sizes: string[]; colors: string[] }>({
    sizes: [],
    colors: [],
  });
  const [loading, setLoading] = useState(true);
  const [filterOpen, setFilterOpen] = useState(false);

  const category = searchParams.get("category") || "all";
  const q = searchParams.get("q") || "";
  const sort = searchParams.get("sort") || "newest";
  const size = searchParams.get("size") || "";
  const color = searchParams.get("color") || "";
  const bestseller = searchParams.get("bestseller") || "";
  const preorder = searchParams.get("preorder") || "";
  const inStock = searchParams.get("in_stock") || "";
  const maxPrice = searchParams.get("max_price") || "";

  const [searchInput, setSearchInput] = useState(q);

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  useEffect(() => {
    apiFetch<{ categories: Category[] }>("/categories?tree=true")
      .then((d) => setCategories(d.categories || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (category && category !== "all") params.set("category", category);
    if (q) params.set("q", q);
    if (sort) params.set("sort", sort);
    if (size) params.set("size", size);
    if (color) params.set("color", color);
    if (bestseller === "true") params.set("bestseller", "true");
    if (preorder === "true") params.set("preorder", "true");
    if (inStock === "true") params.set("in_stock", "true");
    if (maxPrice) params.set("max_price", maxPrice);

    apiFetch<{
      products: Product[];
      facets: { sizes: string[]; colors: string[] };
    }>(`/products?${params.toString()}`)
      .then((d) => {
        setProducts(d.products || []);
        setFacets(d.facets || { sizes: [], colors: [] });
        if (category !== "all") {
          const matched = categories.find((c) => c.slug === category);
          if (matched) trackEvent("category_view", { category_id: matched.id });
        }
      })
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [category, q, sort, size, color, bestseller, preorder, inStock, maxPrice, categories]);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.push(`/shop?${next.toString()}`);
  };

  const clearAll = () => {
    router.push("/shop");
  };

  const activeCategoryName =
    category === "all"
      ? bestseller === "true"
        ? "Signature Bestsellers"
        : preorder === "true"
        ? "Pre-Order Collection"
        : "All Collections"
      : categories.find((c) => c.slug === category)?.name || category;

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-12">
      {/* Heading */}
      <div className="border-b border-[#e8e2d8] pb-8 mb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <p className="text-[10px] uppercase tracking-[3px] text-[#756e67] mb-2">
            House of Midhuna
          </p>
          <h1 className="font-serif-display text-4xl sm:text-5xl font-medium text-[#2c2724] capitalize">
            {activeCategoryName}
          </h1>
          <p className="text-xs text-[#756e67] mt-2">
            {products.length} {products.length === 1 ? "piece" : "pieces"} available · Estimated delivery 10–15 days
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setParam("q", searchInput.trim());
            }}
            className="flex items-center border border-[#ddd5ca] rounded-full bg-white px-4 h-10 w-full sm:w-64"
          >
            <Search size={14} className="text-[#756e67] mr-2 shrink-0" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search styles or fabrics..."
              className="flex-1 bg-transparent text-xs focus:outline-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setParam("q", "");
                }}
              >
                <X size={13} className="text-[#756e67]" />
              </button>
            )}
          </form>

          <select
            value={sort}
            onChange={(e) => setParam("sort", e.target.value)}
            className="h-10 px-4 rounded-full border border-[#ddd5ca] bg-white text-xs text-[#2c2724] focus:outline-none focus:border-[#79152a]"
          >
            <option value="newest">Sort: Newest</option>
            <option value="bestseller">Sort: Bestsellers</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>

          <button
            onClick={() => setFilterOpen(!filterOpen)}
            className="lg:hidden h-10 px-4 rounded-full border border-[#45151d] text-[#45151d] text-xs flex items-center gap-1.5"
          >
            <Filter size={13} /> Filters
          </button>
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex flex-wrap items-center gap-2 mb-8">
        <button
          onClick={() => setParam("category", "")}
          className={`h-9 px-5 rounded-full text-[10px] uppercase tracking-[1.4px] border transition-colors ${
            category === "all"
              ? "bg-[#45151d] text-white border-[#45151d]"
              : "border-[#ddd5ca] text-[#514943] hover:border-[#45151d]"
          }`}
        >
          All
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setParam("category", cat.slug)}
            className={`h-9 px-5 rounded-full text-[10px] uppercase tracking-[1.4px] border transition-colors ${
              category === cat.slug
                ? "bg-[#45151d] text-white border-[#45151d]"
                : "border-[#ddd5ca] text-[#514943] hover:border-[#45151d]"
            }`}
          >
            {cat.name}
          </button>
        ))}
        <button
          onClick={() => setParam("preorder", preorder === "true" ? "" : "true")}
          className={`h-9 px-5 rounded-full text-[10px] uppercase tracking-[1.4px] border transition-colors ${
            preorder === "true"
              ? "bg-[#c79a52] text-white border-[#c79a52]"
              : "border-[#c79a52]/60 text-[#7a5a26] hover:bg-[#c79a52]/10"
          }`}
        >
          Pre-Orders Only
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
        {/* Filter Sidebar */}
        <aside
          className={`${
            filterOpen ? "block" : "hidden"
          } lg:block lg:col-span-3 space-y-6 bg-[#f6f3ec] lg:bg-transparent p-5 lg:p-0 rounded-2xl h-fit`}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-[10px] uppercase tracking-[2px] font-semibold text-[#45151d]">
              Refine By
            </h2>
            <button
              onClick={clearAll}
              className="text-[11px] text-[#79152a] underline"
            >
              Reset All
            </button>
          </div>

          {/* Size Filter */}
          {facets.sizes.length > 0 && (
            <div className="border-t border-[#e8e2d8] pt-4">
              <p className="text-[10px] uppercase tracking-[1.6px] text-[#756e67] mb-3">
                Size
              </p>
              <div className="flex flex-wrap gap-2">
                {facets.sizes.map((s) => (
                  <button
                    key={s}
                    onClick={() => setParam("size", size === s ? "" : s)}
                    className={`px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                      size === s
                        ? "bg-[#45151d] text-white border-[#45151d]"
                        : "bg-white border-[#ddd5ca] text-[#2c2724] hover:border-[#45151d]"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Color Filter */}
          {facets.colors.length > 0 && (
            <div className="border-t border-[#e8e2d8] pt-4">
              <p className="text-[10px] uppercase tracking-[1.6px] text-[#756e67] mb-3">
                Colour
              </p>
              <div className="flex flex-wrap gap-2">
                {facets.colors.map((c) => (
                  <button
                    key={c}
                    onClick={() => setParam("color", color === c ? "" : c)}
                    className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${
                      color === c
                        ? "bg-[#79152a] text-white border-[#79152a]"
                        : "bg-white border-[#ddd5ca] text-[#2c2724] hover:border-[#79152a]"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Price Ceiling */}
          <div className="border-t border-[#e8e2d8] pt-4">
            <p className="text-[10px] uppercase tracking-[1.6px] text-[#756e67] mb-3">
              Max Price
            </p>
            <div className="flex flex-wrap gap-2">
              {["4000", "6000", "8000", "10000"].map((cap) => (
                <button
                  key={cap}
                  onClick={() => setParam("max_price", maxPrice === cap ? "" : cap)}
                  className={`px-3 py-1.5 rounded-full text-xs border ${
                    maxPrice === cap
                      ? "bg-[#45151d] text-white border-[#45151d]"
                      : "bg-white border-[#ddd5ca] text-[#2c2724]"
                  }`}
                >
                  Under ₹{Number(cap).toLocaleString("en-IN")}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2.5 border-t border-[#e8e2d8] pt-4 text-xs text-[#2c2724] cursor-pointer">
            <input
              type="checkbox"
              checked={inStock === "true"}
              onChange={(e) => setParam("in_stock", e.target.checked ? "true" : "")}
              className="accent-[#79152a] w-4 h-4"
            />
            In stock &amp; ready to book
          </label>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="aspect-[3/4] rounded-xl bg-[#eee7dc] animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="py-20 text-center bg-[#f6f3ec] rounded-2xl border border-[#e8e2d8]">
              <p className="font-serif-display text-3xl text-[#2c2724]">
                No pieces matched your filters
              </p>
              <p className="text-xs text-[#756e67] mt-2 mb-6">
                Try clearing a filter or exploring all collections.
              </p>
              <button
                onClick={clearAll}
                className="px-6 py-2.5 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-[1.5px]"
              >
                Show All Pieces
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-x-5 gap-y-10">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="max-w-[1440px] mx-auto px-6 py-16 text-sm text-[#756e67]">Loading collection...</div>}>
      <ShopContent />
    </Suspense>
  );
}
