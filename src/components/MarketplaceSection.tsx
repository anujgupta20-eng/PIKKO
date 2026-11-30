import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MERCH_PRODUCTS, MascotPose, MerchProduct } from '../data/phase1Data';
import { PikkoOfficialLogo, PikkoOfficialMascot } from './PikkoBrandAssets';
import { PikkoMascotSvg } from './PikkoMascotSvg';
import { PikkoIcon } from './icons/PikkoIcon';

export interface CartItem {
  key: string;
  product: MerchProduct;
  size: string;
  colorName: string;
  pose: MascotPose;
  quantity: number;
}

interface MarketplaceSectionProps {
  onAddToCart: (item: Omit<CartItem, 'quantity'>) => void;
  onBuyNow: (item: Omit<CartItem, 'quantity'>) => void;
}

type FilterTab = 'All' | 'Apparel' | 'Drinkware & Bags' | 'Stationery';

export const MarketplaceSection: React.FC<MarketplaceSectionProps> = ({
  onAddToCart,
  onBuyNow,
}) => {
  const { parent } = useAuth();
  const [filter, setFilter] = useState<FilterTab>('All');
  const [selections, setSelections] = useState<
    Record<string, { size: string; colorIdx: number; pose: MascotPose }>
  >(() => {
    const initial: Record<string, { size: string; colorIdx: number; pose: MascotPose }> = {};
    MERCH_PRODUCTS.forEach((p) => {
      initial[p.id] = {
        size: p.sizes[0],
        colorIdx: 0,
        pose: p.defaultPose,
      };
    });
    return initial;
  });
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const visibleProducts =
    filter === 'All'
      ? MERCH_PRODUCTS
      : MERCH_PRODUCTS.filter((p) => p.category === filter);

  const updateSelection = (
    productId: string,
    patch: Partial<{ size: string; colorIdx: number; pose: MascotPose }>
  ) => {
    setSelections((prev) => ({
      ...prev,
      [productId]: { ...prev[productId], ...patch },
    }));
  };

  const buildCartPayload = (product: MerchProduct): Omit<CartItem, 'quantity'> => {
    const sel = selections[product.id];
    const color = product.colors[sel.colorIdx] || product.colors[0];
    return {
      key: `${product.id}-${sel.size}-${color.name}-${sel.pose}`,
      product,
      size: sel.size,
      colorName: color.name,
      pose: sel.pose,
    };
  };

  const handleAdd = (product: MerchProduct) => {
    onAddToCart(buildCartPayload(product));
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1500);
  };

  return (
    <section id="shop" className="py-16 sm:py-20 bg-[#FFFDF7] border-b border-amber-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Header + Official Mascot + Filter Tabs */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-sm font-bold text-rose-600 inline-flex items-center gap-2">
              <PikkoIcon name="shop" className="w-6 h-6" />
              <span>PIKKO Merchandise Marketplace</span>
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 text-balance">
              Official PIKKO gear featuring our pencil mascot
            </h2>
            <p className="text-base text-slate-700 leading-relaxed">
              Pick a product, choose a size and colour, and add official PIKKO merchandise to your bag. Print-on-demand fulfilment &amp; test checkout arrive in Phases 7–8.
            </p>
          </div>

          <div className="bg-white rounded-3xl border-2 border-rose-200 px-5 py-3.5 flex items-center gap-4 max-w-md shadow-xs">
            {parent ? (
              <div className="w-18 h-18 rounded-2xl bg-white border-2 border-amber-300 p-1 shrink-0 overflow-hidden flex items-center justify-center">
                <PikkoOfficialMascot className="w-full h-full" />
              </div>
            ) : (
              <PikkoMascotSvg pose="shopping" className="w-20 h-20 shrink-0" />
            )}
            <div>
              <p className="font-display text-sm font-bold text-slate-900">
                Made-to-Order Family Gear
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Printed with the authentic PIKKO logo &amp; mascot and delivered straight to your doorstep.
              </p>
            </div>
          </div>
        </div>

        {/* Category Filter Tabs + Fulfilment Icons Row */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1.5 rounded-2xl">
            {(
              [
                { tab: 'All', icon: 'shop' },
                { tab: 'Apparel', icon: 'tshirt' },
                { tab: 'Drinkware & Bags', icon: 'backpack' },
                { tab: 'Stationery', icon: 'stationery' },
              ] as const
            ).map(({ tab, icon }) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                  filter === tab
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <PikkoIcon name={icon} className="w-5 h-5" />
                <span>{tab}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-700">
            <span className="inline-flex items-center gap-1.5">
              <PikkoIcon name="stickers" className="w-5 h-5" />
              Sticker Packs Included
            </span>
            <span className="inline-flex items-center gap-1.5">
              <PikkoIcon name="orders" className="w-5 h-5" />
              Order Tracking
            </span>
            <span className="inline-flex items-center gap-1.5">
              <PikkoIcon name="delivery" className="w-5 h-5" />
              Direct Home Delivery
            </span>
          </div>
        </div>

        {/* Product Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleProducts.map((product) => {
            const sel = selections[product.id];
            const activeColor = product.colors[sel.colorIdx] || product.colors[0];
            const wasAdded = justAddedId === product.id;

            return (
              <article
                key={product.id}
                className="bg-white rounded-3xl border-2 border-slate-200 p-5 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-4">
                  {/* Product Visual Preview using the Official Uploaded PIKKO Mascot & Logo */}
                  <div
                    className="rounded-2xl border border-slate-200 p-4 flex flex-col items-center justify-center aspect-[4/3] transition-colors relative"
                    style={{ backgroundColor: activeColor.hex }}
                  >
                    <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-xs flex flex-col items-center justify-center w-56 h-38">
                      {sel.pose === 'smiling' ? (
                        <PikkoOfficialLogo className="w-full h-full" />
                      ) : (
                        <PikkoMascotSvg pose={sel.pose} className="w-28 h-32" />
                      )}
                    </div>
                  </div>

                  {/* Product Header & Price */}
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <PikkoIcon name={product.icon} className="w-7 h-7" />
                        <h3 className="font-display text-xl font-bold text-slate-900 leading-snug">
                          {product.name}
                        </h3>
                      </div>
                      <span className="font-display text-xl font-bold text-slate-900 tabular-nums shrink-0">
                        ${product.price.toFixed(2)}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-500">
                      {product.category} · {activeColor.name}
                    </p>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {product.description}
                    </p>
                  </div>

                  {/* Controls: Colour, Size, Edition */}
                  <div className="space-y-3 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-700">Colour</span>
                      <div className="flex items-center gap-2">
                        {product.colors.map((c, idx) => (
                          <button
                            key={c.name}
                            type="button"
                            onClick={() => updateSelection(product.id, { colorIdx: idx })}
                            aria-label={`Select ${c.name} for ${product.name}`}
                            className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                              sel.colorIdx === idx
                                ? 'border-slate-900 scale-110 ring-2 ring-purple-300'
                                : 'border-slate-300'
                            }`}
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-700">Size</span>
                      <div className="flex flex-wrap items-center gap-1">
                        {product.sizes.map((size) => (
                          <button
                            key={size}
                            type="button"
                            onClick={() => updateSelection(product.id, { size })}
                            className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${
                              sel.size === size
                                ? 'bg-sky-500 text-white border-sky-600'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-sky-400'
                            }`}
                          >
                            {size}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-700">Artwork</span>
                      <div className="flex flex-wrap items-center gap-1">
                        {(['smiling', 'jumping'] as MascotPose[]).map((pose) => (
                          <button
                            key={pose}
                            type="button"
                            onClick={() => updateSelection(product.id, { pose })}
                            className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                              sel.pose === pose
                                ? 'bg-purple-600 text-white border-purple-600'
                                : 'bg-purple-50 text-purple-900 border-purple-200 hover:bg-purple-100'
                            }`}
                          >
                            {pose === 'smiling' ? 'Official Logo' : 'Mascot Edition'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => handleAdd(product)}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-bold text-slate-900 bg-amber-300 hover:bg-amber-400 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {wasAdded ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Added!</span>
                      </>
                    ) : (
                      <>
                        <PikkoIcon name="cart" className="w-5 h-5" />
                        <span>Add to Cart</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onBuyNow(buildCartPayload(product))}
                    className="inline-flex items-center justify-center py-2.5 px-3 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Buy Now
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
