import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PanelSkeleton } from "@/components/Skeletons";
import { Minus, Plus, Trash2 } from "lucide-react";
import { EmptyCaseArt } from "@/components/SceneArt";
import { removeCartItem, setCartItemQuantity } from "@/actions/cart";
import CampaignHintBox from "@/components/CampaignHintBox";
import ProductVisual from "@/components/ProductVisual";
import { getCurrentUser } from "@/lib/auth";
import { ORDER_DISCOUNT_LABEL } from "@/lib/campaign";
import { campaignHintFor } from "@/lib/campaign-server";
import { cartTotals, getCart } from "@/lib/cart";
import { ONLINE_PAYMENT_OPEN } from "@/lib/delivery";
import { formatPrice } from "@/lib/format";

export const metadata: Metadata = {
  title: "Sepetim",
  robots: { index: false },
};

export default function CartPage() {
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <CartContent />
    </Suspense>
  );
}

// Sepet çerezden okunur ve hiç önbelleğe alınmaz.
async function CartContent() {
  const [cart, user] = await Promise.all([getCart(), getCurrentUser()]);
  const { subtotalKurus, count } = cartTotals(cart);

  if (!cart || cart.items.length === 0) {
    return (
      <div className="container-page py-12 text-center sm:py-16">
        {/* Boş kalem kutusu */}
        <div className="relative mx-auto w-fit">
          <span className="theme-fixed pattern-dots grid size-44 place-items-center rounded-full bg-brand-500 sm:size-52">
            <EmptyCaseArt className="w-36 animate-float sm:w-44" />
          </span>
          <p aria-hidden className="absolute -right-10 -top-1 rotate-6 font-hand text-2xl leading-none text-neutral-500 sm:-right-24 sm:text-3xl">
            içi bomboş!
          </p>
        </div>
        <h1 className="mt-6 text-2xl font-extrabold">Sepetiniz boş</h1>
        <p className="mt-2 text-sm text-neutral-600">Ürünleri inceleyip sepetinize ekleyebilirsiniz.</p>
        <Link href="/" className="btn btn-primary mt-6">Alışverişe Başla</Link>
      </div>
    );
  }

  // Hoş geldin indirimi (lib/campaign.ts): tutar siparişte sunucuda kesinleşir.
  const hint = await campaignHintFor(user, subtotalKurus);
  const discountKurus = hint?.kind === "applied" ? hint.discountKurus : 0;

  return (
    <div className="container-page py-8">
      <h1 className="text-2xl font-extrabold md:text-3xl">
        Sepetim <span className="text-base font-semibold text-neutral-500">({count} ürün)</span>
      </h1>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_22rem]">
        <ul className="divide-y divide-neutral-200 rounded-xl border border-neutral-200">
          {cart.items.map((item) => {
            const { product } = item;
            const rootSlug = product.category.parent?.slug ?? product.category.slug;
            return (
              <li key={item.id} className="flex gap-3 p-3 sm:gap-4 sm:p-4">
                <Link href={`/urun/${product.slug}`} className="w-16 shrink-0 sm:w-24">
                  <ProductVisual name={product.name} rootCategorySlug={rootSlug} image={product.images[0]} sizes="96px" />
                </Link>

                {/* Üstte ad + sil, altta adet + tutar: dar ekranda yan yana sığmayan dört öğe iki satıra bölünür. */}
                <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <Link href={`/urun/${product.slug}`} className="break-words text-sm font-bold hover:underline">
                        {product.name}
                      </Link>
                      <p className="mt-1 text-xs text-neutral-500">Birim fiyat: {formatPrice(product.priceKurus)}</p>
                      {item.quantity > product.stock && (
                        <p className="mt-1 text-xs font-bold text-red-700 dark:text-red-400">Stokta yalnızca {product.stock} adet kaldı.</p>
                      )}
                    </div>
                    <form action={removeCartItem.bind(null, item.id)} className="-mr-1 -mt-1 shrink-0">
                      <button type="submit" aria-label={`${product.name} ürününü sepetten çıkar`} className="grid size-10 place-items-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-red-700 dark:text-red-400">
                        <Trash2 size={18} />
                      </button>
                    </form>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center rounded-lg border border-neutral-300">
                      <form action={setCartItemQuantity.bind(null, item.id, item.quantity - 1)}>
                        <button type="submit" aria-label="Adedi azalt" className="grid size-10 place-items-center">
                          <Minus size={14} />
                        </button>
                      </form>
                      <span className="w-8 text-center text-sm font-bold">{item.quantity}</span>
                      <form action={setCartItemQuantity.bind(null, item.id, item.quantity + 1)}>
                        <button
                          type="submit"
                          aria-label="Adedi artır"
                          disabled={item.quantity >= product.stock}
                          className="grid size-10 place-items-center disabled:opacity-30"
                        >
                          <Plus size={14} />
                        </button>
                      </form>
                    </div>

                    <span className="whitespace-nowrap text-base font-extrabold">
                      {formatPrice(product.priceKurus * item.quantity)}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <aside className="h-fit rounded-xl border border-neutral-200 p-5 lg:sticky lg:top-36">
          <h2 className="text-lg font-extrabold">Sipariş Özeti</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-neutral-600">Ara toplam</dt>
              <dd className="font-bold">{formatPrice(subtotalKurus)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-600">Teslimat</dt>
              <dd className="text-right text-neutral-500">{ONLINE_PAYMENT_OPEN ? "Mağazadan ücretsiz; İzmir içi kurye ödeme adımında" : "Mağazadan, ücretsiz"}</dd>
            </div>
            {discountKurus > 0 && (
              <div className="flex justify-between gap-3">
                <dt className="text-neutral-600">{ORDER_DISCOUNT_LABEL}</dt>
                <dd className="shrink-0 font-bold text-green-700 dark:text-green-400">−{formatPrice(discountKurus)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-neutral-200 pt-3 text-base">
              <dt className="font-extrabold">Toplam</dt>
              <dd className="font-extrabold">{formatPrice(subtotalKurus - discountKurus)}</dd>
            </div>
          </dl>
          <CampaignHintBox hint={hint} next="/sepet" />
          <Link href="/odeme" className="btn btn-primary mt-5 w-full">Siparişi Tamamla</Link>
          <Link href="/" className="btn btn-outline mt-2 w-full">Alışverişe Devam Et</Link>
        </aside>
      </div>
    </div>
  );
}
