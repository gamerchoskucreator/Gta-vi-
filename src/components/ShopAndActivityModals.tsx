import React, { useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Car,
  Check,
  DollarSign,
  Flag,
  Heart,
  RotateCcw,
  RotateCw,
  ShoppingBag,
  Shirt,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  CLOTHING_CATALOG,
  CLOTHING_STORES,
  resolveAppearancePatch,
} from '../data/clothingCatalog';
import { MISSIONS, SHOPS, VEHICLE_CATALOG } from '../data/gameData';
import { useControllerMenuNav } from '../hooks/useControllerMenuNav';
import {
  ClothingCategory,
  ClothingItemDef,
  ControllerSettings,
  InventoryEntry,
  MissionDef,
  PlayerAppearance,
  PreviewCameraZoom,
  PurchaseRecord,
  SavedOutfitPreset,
  ShopItem,
} from '../types/game';

const CLOTHING_TABS: Array<{ id: 'all' | ClothingCategory | 'favorites'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'tops', label: 'Tops' },
  { id: 'bottoms', label: 'Bottoms' },
  { id: 'shoes', label: 'Shoes' },
  { id: 'caps', label: 'Caps' },
  { id: 'accessories', label: 'Accessories' },
  { id: 'undergarments', label: 'Base' },
  { id: 'outfits', label: 'Outfits' },
  { id: 'favorites', label: 'Saved' },
];

const StudioPreviewControls: React.FC<{
  zoom: PreviewCameraZoom;
  onChangeZoom?: (z: PreviewCameraZoom) => void;
  onRotatePreview?: (deltaYaw: number) => void;
}> = ({ zoom, onChangeZoom, onRotatePreview }) => {
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);

  return (
    <div
      className="hidden sm:flex flex-1 h-full flex-col justify-between p-6 select-none cursor-grab active:cursor-grabbing"
      onPointerDown={(e) => {
        draggingRef.current = true;
        lastXRef.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current || !onRotatePreview) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        onRotatePreview(dx * 0.012);
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerLeave={() => {
        draggingRef.current = false;
      }}
    >
      <div className="flex justify-end">
        <div className="bg-[#0b1220]/85 border border-white/15 rounded-lg px-3 py-1.5 text-[11px] text-slate-300 flex items-center gap-2 pointer-events-none">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          Drag anywhere on right to rotate 360°
        </div>
      </div>

      <div
        className="flex flex-wrap items-center justify-center gap-2 bg-[#0b1220]/90 border border-white/15 rounded-xl px-3 py-2 self-center shadow-2xl"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {onRotatePreview && (
          <>
            <button
              onClick={() => onRotatePreview(-0.55)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
              title="Rotate Left"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={() => onRotatePreview(0.55)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
              title="Rotate Right"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <div className="w-px h-5 bg-white/15 mx-1" />
          </>
        )}
        <ZoomIn className="w-3.5 h-3.5 text-amber-400 mr-0.5" />
        {(['full', 'outfit', 'face', 'hands'] as PreviewCameraZoom[]).map((z) => (
          <button
            key={z}
            onClick={() => onChangeZoom?.(z)}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize transition ${
              zoom === z
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {z}
          </button>
        ))}
      </div>
    </div>
  );
};

export const ShopModal: React.FC<{
  shopId: string;
  cash: number;
  ownedVehicles: string[];
  ownedClothingIds?: string[];
  savedOutfits?: SavedOutfitPreset[];
  appearance?: PlayerAppearance;
  previewZoom?: PreviewCameraZoom;
  inventory: InventoryEntry[];
  history: PurchaseRecord[];
  controllerSettings: ControllerSettings;
  onBuy: (item: ShopItem, shopName: string) => void;
  onPreviewAppearance?: (ap: PlayerAppearance | null) => void;
  onPurchaseClothing?: (itemId: string, selectedColor: string) => { ok: boolean; message: string };
  onEquipClothing?: (itemId: string, selectedColor?: string) => boolean;
  onSaveOutfit?: (name: string, tag: string, ap: PlayerAppearance) => void;
  onApplyOutfit?: (presetId: string) => void;
  onDeleteOutfit?: (presetId: string) => void;
  onChangeZoom?: (zoom: PreviewCameraZoom) => void;
  onRotatePreview?: (deltaYaw: number) => void;
  onClose: () => void;
}> = ({
  shopId,
  cash,
  ownedVehicles,
  ownedClothingIds = [],
  savedOutfits = [],
  appearance,
  previewZoom = 'outfit',
  inventory,
  history,
  controllerSettings,
  onBuy,
  onPreviewAppearance,
  onPurchaseClothing,
  onEquipClothing,
  onSaveOutfit,
  onApplyOutfit,
  onDeleteOutfit,
  onChangeZoom,
  onRotatePreview,
  onClose,
}) => {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const [tab, setTab] = useState<'catalog' | 'inventory' | 'history'>('catalog');
  const [clothCat, setClothCat] = useState<'all' | ClothingCategory | 'favorites'>('all');
  const [selectedColors, setSelectedColors] = useState<Record<string, string>>({});
  const [previewedAp, setPreviewedAp] = useState<PlayerAppearance | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [presetName, setPresetName] = useState('');
  const [presetTag, setPresetTag] = useState('Street');

  const shop = SHOPS[shopId] || SHOPS.shop_bistro;
  const isClothingStore = Boolean(shop.clothingStoreType);
  const storeMeta = shop.clothingStoreType ? CLOTHING_STORES[shop.clothingStoreType] : null;

  const storeItems = useMemo(() => {
    if (!shop.clothingStoreType) return [];
    return CLOTHING_CATALOG.filter((item) => item.storeTypes.includes(shop.clothingStoreType!));
  }, [shop.clothingStoreType]);

  const filteredClothItems = useMemo(() => {
    if (clothCat === 'all') return storeItems;
    if (clothCat === 'favorites') return [];
    return storeItems.filter((item) => item.category === clothCat);
  }, [storeItems, clothCat]);

  const handleClose = () => {
    onPreviewAppearance?.(null);
    onClose();
  };

  useControllerMenuNav({
    enabled: true,
    containerRef: modalRef,
    controllerSettings,
    onBack: handleClose,
  });

  if (isClothingStore && storeMeta && appearance) {
    const activePreview = previewedAp || appearance;

    const previewItem = (item: ClothingItemDef, colorOverride?: string) => {
      const col = colorOverride || selectedColors[item.id] || item.defaultColor;
      const next = resolveAppearancePatch(
        activePreview,
        item.appearancePatch,
        item.colorTargetField,
        col
      );
      setPreviewedAp(next);
      onPreviewAppearance?.(next);
    };

    const handleBuyOrEquip = (item: ClothingItemDef) => {
      const col = selectedColors[item.id] || item.defaultColor;
      const owned = ownedClothingIds.includes(item.id) || item.price === 0;
      if (owned && onEquipClothing) {
        onEquipClothing(item.id, col);
        const next = resolveAppearancePatch(
          activePreview,
          item.appearancePatch,
          item.colorTargetField,
          col
        );
        setPreviewedAp(next);
        setStatusMsg({ text: `Equipped ${item.name}`, ok: true });
      } else if (onPurchaseClothing) {
        const res = onPurchaseClothing(item.id, col);
        setStatusMsg({ text: res.message, ok: res.ok });
        if (res.ok) {
          const next = resolveAppearancePatch(
            activePreview,
            item.appearancePatch,
            item.colorTargetField,
            col
          );
          setPreviewedAp(next);
        }
      }
    };

    return (
      <div className="fixed inset-0 z-40 flex items-stretch pointer-events-auto bg-gradient-to-r from-[#060911]/85 via-transparent to-transparent">
        {/* Docked Left Store Panel */}
        <div
          ref={modalRef}
          className="w-full sm:w-[440px] h-full bg-[#0c1322]/96 border-r border-white/15 flex flex-col overflow-hidden shadow-2xl"
        >
          {/* Store Header */}
          <div className="px-4 py-3.5 border-b border-white/10 bg-[#080d18]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: storeMeta.accentColor }}
                  />
                  <h2 className="font-display font-bold text-lg text-slate-100 leading-tight">
                    {storeMeta.name}
                  </h2>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {storeMeta.keeperName}: “{shop.greeting}”
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-num font-bold text-emerald-400 text-sm bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 rounded-md">
                  ${cash.toLocaleString()}
                </span>
                <button
                  onClick={handleClose}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Featured Brands Strip */}
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {storeMeta.featuredBrands.map((brand) => (
                <span
                  key={brand}
                  className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded bg-slate-800/90 text-slate-300 border border-white/10"
                >
                  {brand}
                </span>
              ))}
            </div>

            {/* Mobile quick rotate & zoom bar */}
            <div className="flex sm:hidden items-center justify-between gap-1.5 mt-2.5 pt-2 border-t border-white/10">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => onRotatePreview?.(-0.6)}
                  className="p-1.5 rounded bg-slate-800 text-slate-200"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onRotatePreview?.(0.6)}
                  className="p-1.5 rounded bg-slate-800 text-slate-200"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-1">
                {(['full', 'outfit', 'face'] as PreviewCameraZoom[]).map((z) => (
                  <button
                    key={z}
                    onClick={() => onChangeZoom?.(z)}
                    className={`px-2 py-1 rounded text-[11px] font-semibold capitalize ${
                      previewZoom === z ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {z}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Category Filter Strip */}
          <div className="flex gap-1.5 px-4 py-2 border-b border-white/10 bg-[#090e1a] overflow-x-auto">
            {CLOTHING_TABS.map((t) => {
              const count =
                t.id === 'all'
                  ? storeItems.length
                  : t.id === 'favorites'
                  ? savedOutfits.length
                  : storeItems.filter((i) => i.category === t.id).length;
              if (t.id !== 'all' && t.id !== 'favorites' && count === 0) return null;
              return (
                <button
                  key={t.id}
                  onClick={() => setClothCat(t.id)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold shrink-0 transition ${
                    clothCat === t.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {t.label}
                  {t.id === 'favorites' && count > 0 ? ` (${count})` : ''}
                </button>
              );
            })}
          </div>

          {statusMsg && (
            <div
              className={`px-4 py-2 text-xs font-semibold border-b border-white/10 flex items-center justify-between ${
                statusMsg.ok ? 'bg-emerald-950/70 text-emerald-300' : 'bg-rose-950/70 text-rose-300'
              }`}
            >
              <span>{statusMsg.text}</span>
              <button
                onClick={() => setStatusMsg(null)}
                className="text-slate-400 hover:text-white ml-2"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Items or Saved Favorites */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {clothCat === 'favorites' ? (
              <div className="space-y-3">
                <div className="bg-slate-900/90 border border-white/10 rounded-lg p-3 space-y-2">
                  <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    <BookmarkPlus className="w-4 h-4 text-amber-400" />
                    Save Current Look as Favorite Outfit
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={presetName}
                      onChange={(e) => setPresetName(e.target.value)}
                      placeholder="Outfit name (e.g. Coral Beach)"
                      className="flex-1 bg-slate-950 border border-white/15 rounded-md px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
                    />
                    <select
                      value={presetTag}
                      onChange={(e) => setPresetTag(e.target.value)}
                      className="bg-slate-950 border border-white/15 rounded-md px-2 py-1.5 text-xs text-slate-200"
                    >
                      <option value="Casual">Casual</option>
                      <option value="Street">Street</option>
                      <option value="Sport">Sport</option>
                      <option value="Luxury">Luxury</option>
                      <option value="Nightlife">Nightlife</option>
                    </select>
                  </div>
                  <button
                    onClick={() => {
                      if (!onSaveOutfit) return;
                      onSaveOutfit(presetName || `${storeMeta.name} Fit`, presetTag, activePreview);
                      setPresetName('');
                    }}
                    className="w-full py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                  >
                    Save Current Preview
                  </button>
                </div>

                {savedOutfits.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">
                    No saved favorite outfits yet. Try on pieces and save your style above.
                  </p>
                ) : (
                  savedOutfits.map((preset) => (
                    <div
                      key={preset.id}
                      className="bg-slate-900/80 border border-white/10 rounded-lg p-3 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-sm font-semibold text-slate-100 flex items-center gap-1.5">
                          <Heart className="w-3.5 h-3.5 text-rose-400" />
                          {preset.name}
                        </div>
                        <div className="text-[11px] text-slate-400 uppercase">{preset.tag}</div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            onApplyOutfit?.(preset.id);
                            setPreviewedAp(preset.appearance);
                          }}
                          className="px-3 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                        >
                          Equip
                        </button>
                        <button
                          onClick={() => onDeleteOutfit?.(preset.id)}
                          className="p-1.5 rounded-md bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white"
                          title="Delete Preset"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              filteredClothItems.map((item) => {
                const chosenColor = selectedColors[item.id] || item.defaultColor;
                const isOwned = ownedClothingIds.includes(item.id) || item.price === 0;
                const canAfford = cash >= item.price;

                return (
                  <div
                    key={item.id}
                    onMouseEnter={() => previewItem(item)}
                    onClick={() => previewItem(item)}
                    className="bg-slate-900/85 hover:bg-slate-900 border border-white/10 hover:border-amber-400/40 rounded-lg p-3 space-y-2 cursor-pointer transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-800 text-amber-300">
                            {item.brand}
                          </span>
                          <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-800/70 text-slate-400">
                            {item.fit}
                          </span>
                          {isOwned && (
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                              Owned
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-semibold text-slate-100 mt-1">{item.name}</div>
                        <div className="text-xs text-slate-400">{item.description}</div>
                      </div>
                      <button
                        disabled={!isOwned && !canAfford}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleBuyOrEquip(item);
                        }}
                        className={`px-3 py-1.5 rounded-md text-xs font-bold shrink-0 ${
                          isOwned
                            ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                            : canAfford
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {isOwned ? 'Equip' : `Buy $${item.price}`}
                      </button>
                    </div>

                    {item.colors.length > 0 && (
                      <div className="flex items-center gap-1.5 pt-1">
                        <span className="text-[10px] text-slate-400 mr-1">Color:</span>
                        {item.colors.map((c) => (
                          <button
                            key={c}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedColors((prev) => ({ ...prev, [item.id]: c }));
                              previewItem(item, c);
                            }}
                            className={`w-5 h-5 rounded-full border-2 transition ${
                              chosenColor === c ? 'border-amber-400 scale-110' : 'border-white/25'
                            }`}
                            style={{ backgroundColor: c }}
                            title={c}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Reset preview footer */}
          {previewedAp && (
            <div className="px-4 py-2.5 border-t border-white/10 bg-[#080d18] flex items-center justify-between text-xs">
              <span className="text-slate-400">Live Fitting Room Active</span>
              <button
                onClick={() => {
                  setPreviewedAp(null);
                  onPreviewAppearance?.(null);
                }}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
              >
                Reset Preview
              </button>
            </div>
          )}
        </div>

        {/* Right Side Live 3D Fitting Room Controls */}
        <StudioPreviewControls
          zoom={previewZoom}
          onChangeZoom={onChangeZoom}
          onRotatePreview={onRotatePreview}
        />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
      <div
        ref={modalRef}
        className="w-full max-w-3xl max-h-[85dvh] bg-[#0f172a] border border-white/15 rounded-xl flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display font-bold text-lg text-slate-100">{shop.name}</h2>
              <p className="text-xs text-slate-400">
                {shop.keeperName}: “{shop.greeting}”
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono-num font-bold text-emerald-400 text-sm">
              ${cash.toLocaleString()}
            </span>
            <button onClick={handleClose} className="p-2 rounded-lg bg-slate-800 text-slate-200">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex gap-2 px-5 py-2 border-b border-white/10 bg-[#0b0f17]">
          {(['catalog', 'inventory', 'history'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1 rounded text-xs font-semibold capitalize ${
                tab === t ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
          {tab === 'catalog' &&
            shop.items.map((item) => {
              const alreadyOwned =
                item.effect?.vehicleSpecId && ownedVehicles.includes(item.effect.vehicleSpecId);
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between bg-slate-900/80 border border-white/10 rounded-lg px-4 py-3"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-100">{item.name}</div>
                    <div className="text-xs text-slate-400">{item.description}</div>
                  </div>
                  <button
                    disabled={cash < item.price || Boolean(alreadyOwned)}
                    onClick={() => onBuy(item, shop.name)}
                    className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-xs font-bold text-slate-950 shrink-0"
                  >
                    {alreadyOwned ? 'Owned' : `Buy $${item.price}`}
                  </button>
                </div>
              );
            })}

          {tab === 'inventory' &&
            (inventory.length === 0 ? (
              <p className="text-xs text-slate-400">Your inventory is empty.</p>
            ) : (
              inventory.map((entry) => (
                <div
                  key={entry.itemId}
                  className="flex items-center justify-between bg-slate-900/70 border border-white/10 rounded-lg px-4 py-2.5 text-xs"
                >
                  <span className="font-semibold text-slate-200">{entry.name}</span>
                  <span className="font-mono-num text-amber-400">x{entry.quantity}</span>
                </div>
              ))
            ))}

          {tab === 'history' &&
            (history.length === 0 ? (
              <p className="text-xs text-slate-400">No purchases recorded yet.</p>
            ) : (
              history.slice(0, 20).map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between bg-slate-900/70 border border-white/10 rounded-lg px-4 py-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-200">{h.itemName}</span>
                    <span className="text-slate-400"> · {h.shopName}</span>
                  </div>
                  <span className="font-mono-num text-rose-400">-${h.price}</span>
                </div>
              ))
            ))}
        </div>
      </div>
    </div>
  );
};

export const WardrobeModal: React.FC<{
  appearance: PlayerAppearance;
  ownedClothingIds?: string[];
  savedOutfits?: SavedOutfitPreset[];
  previewZoom?: PreviewCameraZoom;
  controllerSettings: ControllerSettings;
  onChange: (next: PlayerAppearance) => void;
  onEquipClothing?: (itemId: string, selectedColor?: string) => boolean;
  onSaveOutfit?: (name: string, tag: string, ap: PlayerAppearance) => void;
  onApplyOutfit?: (presetId: string) => void;
  onDeleteOutfit?: (presetId: string) => void;
  onChangeZoom?: (zoom: PreviewCameraZoom) => void;
  onRotatePreview?: (deltaYaw: number) => void;
  onClose: () => void;
}> = ({
  appearance,
  ownedClothingIds = [],
  savedOutfits = [],
  previewZoom = 'outfit',
  controllerSettings,
  onChange,
  onEquipClothing,
  onSaveOutfit,
  onApplyOutfit,
  onDeleteOutfit,
  onChangeZoom,
  onRotatePreview,
  onClose,
}) => {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const [wardrobeTab, setWardrobeTab] = useState<'style' | 'owned' | 'outfits'>('style');
  const [presetName, setPresetName] = useState('');
  const [presetTag, setPresetTag] = useState('Casual');

  useControllerMenuNav({ enabled: true, containerRef: modalRef, controllerSettings, onBack: onClose });

  const swatches = [
    '#f8fafc',
    '#1e3a5f',
    '#991b1b',
    '#14532d',
    '#111827',
    '#d97706',
    '#4f46e5',
    '#78716c',
    '#e5e2d9',
    '#56533e',
  ];
  const skinSwatches = ['#f1c7ad', '#d9a484', '#c68b67', '#9c6644', '#6b422b'];
  const ownedItems = useMemo(
    () => CLOTHING_CATALOG.filter((c) => ownedClothingIds.includes(c.id) || c.price === 0),
    [ownedClothingIds]
  );

  return (
    <div className="fixed inset-0 z-40 flex items-stretch pointer-events-auto bg-gradient-to-r from-[#060911]/85 via-transparent to-transparent">
      <div
        ref={modalRef}
        className="w-full sm:w-[440px] h-full bg-[#0c1322]/96 border-r border-white/15 flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-[#080d18]">
          <div className="flex items-center gap-2">
            <Shirt className="w-5 h-5 text-amber-400" />
            <h2 className="font-display font-bold text-lg text-slate-100">Wardrobe & Style Studio</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-1.5 px-5 py-2 border-b border-white/10 bg-[#090e1a]">
          {([
            { id: 'style', label: 'Customize' },
            { id: 'owned', label: `Owned (${ownedItems.length})` },
            { id: 'outfits', label: `Outfits (${savedOutfits.length})` },
          ] as const).map((t) => (
            <button
              key={t.id}
              onClick={() => setWardrobeTab(t.id)}
              className={`px-3 py-1 rounded text-xs font-semibold ${
                wardrobeTab === t.id ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {wardrobeTab === 'style' && (
            <>
              <div>
                <div className="text-slate-400 mb-1.5">Skin Tone</div>
                <div className="flex flex-wrap gap-2">
                  {skinSwatches.map((c) => (
                    <button
                      key={c}
                      onClick={() => onChange({ ...appearance, skinTone: c })}
                      className={`w-7 h-7 rounded-full border-2 ${
                        appearance.skinTone === c ? 'border-amber-400 scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-slate-400 mb-1.5">Top Style</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['tank', 'tshirt', 'crop', 'polo', 'hoodie', 'jacket', 'jersey', 'formal', 'oversized'] as const).map((ts) => (
                    <button
                      key={ts}
                      onClick={() =>
                        onChange({
                          ...appearance,
                          topStyle: ts,
                          hasJacket: ts === 'hoodie' || ts === 'jacket' || ts === 'formal',
                        })
                      }
                      className={`py-1.5 rounded capitalize border ${
                        (appearance.topStyle || 'tshirt') === ts
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold'
                          : 'bg-slate-900 text-slate-300 border-white/10'
                      }`}
                    >
                      {ts}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-slate-400 mb-1.5">Shirt Color</div>
                <div className="flex flex-wrap gap-2">
                  {swatches.map((c) => (
                    <button
                      key={c}
                      onClick={() => onChange({ ...appearance, shirtColor: c })}
                      className={`w-7 h-7 rounded-full border-2 ${
                        appearance.shirtColor === c ? 'border-amber-400 scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-300">Wear Outer Jacket / Hoodie</span>
                <button
                  onClick={() => onChange({ ...appearance, hasJacket: !appearance.hasJacket })}
                  className={`px-3 py-1 rounded font-semibold ${
                    appearance.hasJacket ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {appearance.hasJacket ? 'Jacket On' : 'Shirt Only'}
                </button>
              </div>

              {appearance.hasJacket && (
                <div>
                  <div className="text-slate-400 mb-1.5">Outerwear Color</div>
                  <div className="flex flex-wrap gap-2">
                    {swatches.map((c) => (
                      <button
                        key={c}
                        onClick={() => onChange({ ...appearance, jacketColor: c })}
                        className={`w-7 h-7 rounded-full border-2 ${
                          appearance.jacketColor === c ? 'border-amber-400 scale-110' : 'border-white/20'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="text-slate-400 mb-1.5">Bottom Silhouette</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['cargo_shorts', 'cargo_jeans', 'skinny', 'baggy', 'joggers', 'shorts', 'formal_trousers', 'skirt'] as const).map((bs) => (
                    <button
                      key={bs}
                      onClick={() => onChange({ ...appearance, bottomStyle: bs })}
                      className={`py-1.5 rounded capitalize border text-[11px] ${
                        (appearance.bottomStyle || 'cargo_jeans') === bs
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold'
                          : 'bg-slate-900 text-slate-300 border-white/10'
                      }`}
                    >
                      {bs.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-slate-400 mb-1.5">Bottom Color</div>
                <div className="flex flex-wrap gap-2">
                  {swatches.map((c) => (
                    <button
                      key={c}
                      onClick={() => onChange({ ...appearance, pantsColor: c })}
                      className={`w-7 h-7 rounded-full border-2 ${
                        appearance.pantsColor === c ? 'border-amber-400 scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-slate-400 mb-1.5">Footwear Color</div>
                <div className="flex flex-wrap gap-2">
                  {swatches.map((c) => (
                    <button
                      key={c}
                      onClick={() => onChange({ ...appearance, shoeColor: c })}
                      className={`w-7 h-7 rounded-full border-2 ${
                        appearance.shoeColor === c ? 'border-amber-400 scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-slate-400 mb-1.5">Hairstyle</div>
                <div className="grid grid-cols-4 gap-2">
                  {(['short', 'fade', 'long', 'cap'] as const).map((hs) => (
                    <button
                      key={hs}
                      onClick={() => onChange({ ...appearance, hairStyle: hs })}
                      className={`py-1.5 rounded capitalize border ${
                        appearance.hairStyle === hs
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold'
                          : 'bg-slate-900 text-slate-300 border-white/10'
                      }`}
                    >
                      {hs}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-slate-400 mb-1.5">Headwear</div>
                <div className="grid grid-cols-5 gap-1.5">
                  {(['none', 'cap', 'snapback', 'beanie', 'fedora'] as const).map((hat) => (
                    <button
                      key={hat}
                      onClick={() =>
                        onChange({
                          ...appearance,
                          hatStyle: hat === 'none' ? 'none' : hat === 'fedora' ? 'fedora' : 'cap',
                          capStyle: hat,
                        })
                      }
                      className={`py-1.5 rounded capitalize border text-[11px] ${
                        (appearance.capStyle || appearance.hatStyle || 'none') === hat
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold'
                          : 'bg-slate-900 text-slate-300 border-white/10'
                      }`}
                    >
                      {hat}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-slate-400 mb-1.5">Accessory</div>
                <div className="grid grid-cols-4 gap-2">
                  {(['none', 'sunglasses', 'watch', 'backpack'] as const).map((acc) => (
                    <button
                      key={acc}
                      onClick={() => onChange({ ...appearance, accessory: acc })}
                      className={`py-1.5 rounded capitalize border ${
                        appearance.accessory === acc
                          ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold'
                          : 'bg-slate-900 text-slate-300 border-white/10'
                      }`}
                    >
                      {acc}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={() => onChange({ ...appearance, necklace: !appearance.necklace })}
                  className={`py-1.5 rounded font-semibold ${
                    appearance.necklace ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  Chain: {appearance.necklace ? 'On' : 'Off'}
                </button>
                <button
                  onClick={() => onChange({ ...appearance, earrings: !appearance.earrings })}
                  className={`py-1.5 rounded font-semibold ${
                    appearance.earrings ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  Earrings: {appearance.earrings ? 'On' : 'Off'}
                </button>
                <button
                  onClick={() => onChange({ ...appearance, bracelet: !appearance.bracelet })}
                  className={`py-1.5 rounded font-semibold ${
                    appearance.bracelet ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  Bracelets: {appearance.bracelet ? 'On' : 'Off'}
                </button>
                <button
                  onClick={() => onChange({ ...appearance, ring: !appearance.ring })}
                  className={`py-1.5 rounded font-semibold ${
                    appearance.ring ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  Ring: {appearance.ring ? 'On' : 'Off'}
                </button>
              </div>
            </>
          )}

          {wardrobeTab === 'owned' && (
            <div className="space-y-2">
              {ownedItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-slate-900/85 border border-white/10 rounded-lg p-3 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-[10px] font-bold text-amber-400 uppercase">{item.brand}</div>
                    <div className="text-sm font-semibold text-slate-100">{item.name}</div>
                    <div className="text-[11px] text-slate-400 capitalize">{item.category}</div>
                  </div>
                  <button
                    onClick={() => onEquipClothing?.(item.id, item.defaultColor)}
                    className="px-3 py-1.5 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold shrink-0"
                  >
                    Equip
                  </button>
                </div>
              ))}
            </div>
          )}

          {wardrobeTab === 'outfits' && (
            <div className="space-y-3">
              <div className="bg-slate-900/90 border border-white/10 rounded-lg p-3 space-y-2">
                <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                  <BookmarkPlus className="w-4 h-4 text-amber-400" />
                  Save Current Outfit Preset
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    placeholder="Preset name..."
                    className="flex-1 bg-slate-950 border border-white/15 rounded-md px-2.5 py-1.5 text-xs text-slate-100"
                  />
                  <select
                    value={presetTag}
                    onChange={(e) => setPresetTag(e.target.value)}
                    className="bg-slate-950 border border-white/15 rounded-md px-2 py-1.5 text-xs text-slate-200"
                  >
                    <option value="Casual">Casual</option>
                    <option value="Street">Street</option>
                    <option value="Sport">Sport</option>
                    <option value="Luxury">Luxury</option>
                  </select>
                </div>
                <button
                  onClick={() => {
                    if (!onSaveOutfit) return;
                    onSaveOutfit(presetName || 'Meridian Style', presetTag, appearance);
                    setPresetName('');
                  }}
                  className="w-full py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                >
                  Save Outfit
                </button>
              </div>

              {savedOutfits.length === 0 ? (
                <p className="text-slate-400 text-center py-6">No saved outfits yet.</p>
              ) : (
                savedOutfits.map((preset) => (
                  <div
                    key={preset.id}
                    className="bg-slate-900/80 border border-white/10 rounded-lg p-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-100">{preset.name}</div>
                      <div className="text-[11px] text-slate-400 uppercase">{preset.tag}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onApplyOutfit?.(preset.id)}
                        className="px-3 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                      >
                        Equip
                      </button>
                      <button
                        onClick={() => onDeleteOutfit?.(preset.id)}
                        className="p-1.5 rounded-md bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      <StudioPreviewControls
        zoom={previewZoom}
        onChangeZoom={onChangeZoom}
        onRotatePreview={onRotatePreview}
      />
    </div>
  );
};

export const GarageModal: React.FC<{
  ownedVehicles: string[];
  activeVehicleId: string;
  controllerSettings: ControllerSettings;
  onSelectVehicle: (specId: string) => void;
  onClose: () => void;
}> = ({ ownedVehicles, activeVehicleId, controllerSettings, onSelectVehicle, onClose }) => {
  const modalRef = useRef<HTMLDivElement | null>(null);
  useControllerMenuNav({ enabled: true, containerRef: modalRef, controllerSettings, onBack: onClose });

  return (
    <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
      <div
        ref={modalRef}
        className="w-full max-w-2xl max-h-[82dvh] bg-[#0f172a] border border-white/15 rounded-xl flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Car className="w-5 h-5 text-amber-400" />
            <h2 className="font-display font-bold text-lg text-slate-100">Meridian Garage</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg bg-slate-800 text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
          {VEHICLE_CATALOG.filter((v) => ownedVehicles.includes(v.id)).map((v) => {
            const isActive = v.id === activeVehicleId;
            return (
              <div
                key={v.id}
                className="flex items-center justify-between bg-slate-900/80 border border-white/10 rounded-lg px-4 py-3"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-100">{v.name}</div>
                  <div className="text-xs text-slate-400 font-mono-num">
                    {v.vehicleClass.toUpperCase()} · Top Speed {Math.round(v.maxSpeed * 3.6)} km/h
                  </div>
                </div>
                <button
                  onClick={() => {
                    onSelectVehicle(v.id);
                    onClose();
                  }}
                  className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold ${
                    isActive
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  }`}
                >
                  {isActive && <Check className="w-3.5 h-3.5" />}
                  {isActive ? 'Summon Active' : 'Deliver Here'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const MissionModal: React.FC<{
  activeMissionId: string | null;
  completedIds: string[];
  controllerSettings: ControllerSettings;
  onStartMission: (m: MissionDef) => void;
  onAbandon: () => void;
  onClose: () => void;
}> = ({
  activeMissionId,
  completedIds,
  controllerSettings,
  onStartMission,
  onAbandon,
  onClose,
}) => {
  const modalRef = useRef<HTMLDivElement | null>(null);
  useControllerMenuNav({ enabled: true, containerRef: modalRef, controllerSettings, onBack: onClose });

  return (
    <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
      <div
        ref={modalRef}
        className="w-full max-w-3xl max-h-[84dvh] bg-[#0f172a] border border-white/15 rounded-xl flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Flag className="w-5 h-5 text-amber-400" />
            <h2 className="font-display font-bold text-lg text-slate-100">Missions & Contracts</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg bg-slate-800 text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {MISSIONS.map((m) => {
            const isActive = activeMissionId === m.id;
            const done = completedIds.includes(m.id);
            return (
              <div
                key={m.id}
                className="bg-slate-900/80 border border-white/10 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-100 text-sm">{m.title}</span>
                    <span className="text-xs text-amber-400 uppercase">{m.type}</span>
                    {done && <span className="text-xs text-emerald-400">· Completed</span>}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{m.description}</p>
                  <div className="text-xs text-slate-300 mt-1 font-mono-num">
                    Giver: {m.giver} · Reward: ${m.rewardCash.toLocaleString()}
                    {m.timeLimitSec ? ` · Time Limit: ${m.timeLimitSec}s` : ''}
                  </div>
                </div>
                {isActive ? (
                  <button
                    onClick={onAbandon}
                    className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold shrink-0"
                  >
                    Abandon
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      onStartMission(m);
                      onClose();
                    }}
                    className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shrink-0"
                  >
                    {done ? 'Replay' : 'Accept'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const DialogueOverlay: React.FC<{
  title: string;
  body: string;
  isAtm?: boolean;
  cash: number;
  controllerSettings: ControllerSettings;
  onAtmBonus?: () => void;
  onClose: () => void;
}> = ({ title, body, isAtm, cash, controllerSettings, onAtmBonus, onClose }) => {
  const modalRef = useRef<HTMLDivElement | null>(null);
  useControllerMenuNav({ enabled: true, containerRef: modalRef, controllerSettings, onBack: onClose });

  return (
    <div className="fixed inset-0 z-40 bg-black/60 flex items-end justify-center p-4 sm:p-8">
      <div
        ref={modalRef}
        className="w-full max-w-xl bg-[#0f172a] border border-amber-400/40 rounded-xl p-5 shadow-2xl space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-base text-amber-400">{title}</h3>
          <button onClick={onClose} className="p-1.5 rounded bg-slate-800 text-slate-300">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-sm text-slate-200 leading-relaxed">{body}</p>
        {isAtm && (
          <div className="flex items-center justify-between pt-2 border-t border-white/10">
            <span className="text-xs font-mono-num text-emerald-400">
              Account Balance: ${cash.toLocaleString()}
            </span>
            <button
              onClick={onAtmBonus}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold"
            >
              <DollarSign className="w-3.5 h-3.5" /> Claim Daily Stipend (+$250)
            </button>
          </div>
        )}
        <div className="flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
};
