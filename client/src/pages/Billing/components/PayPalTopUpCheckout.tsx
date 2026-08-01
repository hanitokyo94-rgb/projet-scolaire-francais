import { useState, useEffect } from "react";
import { PayPalScriptProvider, PayPalButtons } from "@paypal/react-paypal-js";
import { api } from "@/lib/api";
interface PayPalTopUpCheckoutProps {
  amount: string;
  packageId: string;
  guildId: string;
  clientId: string;
  onApprove: (orderId: string) => void;
  onError: (error: any) => void;
}
export function PayPalTopUpCheckout({
  amount,
  packageId,
  guildId,
  clientId,
  onApprove,
  onError,
}: PayPalTopUpCheckoutProps) {
  const [isReady, setIsReady] = useState(false);
  return (
    <PayPalScriptProvider
      options={{ clientId, currency: "USD", intent: "capture" }}
    >
      {" "}
      <PayPalButtons
        style={{
          layout: "vertical",
          color: "gold",
          shape: "rect",
          label: "paypal",
        }}
        createOrder={async () => {
          try {
            const res = await api.post(`/paypal/topup/create-order`, {
              guildId,
              packageId,
            });
            return res.data.orderId;
          } catch (err: any) {
            onError(err.message || "Failed to create order");
            throw err;
          }
        }}
        onApprove={async (data) => {
          onApprove(data.orderID);
        }}
        onError={(err) => {
          onError(err);
        }}
      />{" "}
    </PayPalScriptProvider>
  );
}
