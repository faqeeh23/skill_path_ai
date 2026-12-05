export const money = (amount, currency = "usd") =>
  new Intl.NumberFormat(undefined, { style: "currency", currency }).format(
    amount / 100,
  );

export function isCheckoutPaid(checkout) {
  return checkout?.status === "complete" && checkout.payment_status === "paid";
}
