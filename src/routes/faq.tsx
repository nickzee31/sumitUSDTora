import { createFileRoute } from "@tanstack/react-router";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { PageHero, meta } from "@/components/site/Layout";

export const Route = createFileRoute("/faq")({
  head: () => meta("FAQ — Buying USDT with INR | SumitUSDTora", "Rates, networks, settlement times, safety and limits — answered."),
  component: Faq,
});

const QS = [
  ["Is SumitUSDTora safe or a scam?", "Every order is tied to your signed-in account, gets a unique order reference and is reviewed by a real person. Your USDT goes straight to the wallet address you enter. We never ask for your wallet password, seed phrase, private key or UPI PIN, so nobody here can touch your funds."],
  ["How can I check that my USDT was really sent?", "When an order is completed, it shows the blockchain transaction ID. Paste that ID into the official explorer for your network (Tronscan, BscScan, Etherscan or PolygonScan) and see the transfer to your wallet yourself."],
  ["What happens after I pay by UPI?", "You upload your payment screenshot and UTR number. Our team checks that the money has arrived, then sends the USDT. You can follow every stage live in My Portal and on the Orders page."],
  ["What if my payment is not received or my order is rejected?", "If a payment cannot be matched, the order is marked as rejected with a reason you can see. Message us on WhatsApp with your order reference and we will help you sort it out."],
  ["Will you ever ask for my UPI PIN, OTP or seed phrase?", "Never. Do not share your UPI PIN, bank OTP, wallet seed phrase or private key with anyone, including people claiming to be from SumitUSDTora. We only need your wallet address and payment screenshot."],
  ["How do I know I am paying the right account?", "Pay only to the UPI ID and QR code shown on the checkout page of this website. If someone sends you a different UPI ID by chat or call, do not pay and contact our WhatsApp support first."],
  ["Is my personal and payment information private?", "Your profile, orders and payment screenshots are visible only to you and our review team. Other customers cannot see them."],
  ["Is the rate locked when I place an order?", "Yes. The rate shown on your quote is the rate used for your order, so the USDT amount you see is the amount you receive."],
  ["What is the minimum order amount?", "Your first order starts at ₹500, your second at ₹1,500 and from your third order onward the minimum is ₹5,000."],
  ["Do you keep my USDT in a wallet?", "No. We do not hold customer balances. USDT is sent directly to the wallet address you provide for each order."],
  ["What if I enter the wrong wallet address or network?", "Double-check before you submit. We check that the address format matches the chosen network, but blockchain transfers cannot be reversed once sent."],
  ["How do I contact support?", "Tap the WhatsApp button on any page. Include your order reference so we can help faster."],
  ["How is my USDT amount calculated?", "There are no service or platform fees. Your INR amount is simply divided by the locked INR-to-USDT rate."],
  ["Which networks are supported?", "USDT is delivered on TRON (TRC20), BNB Smart Chain (BEP20), Ethereum (ERC20) and Polygon (POL). Choose the network your receiving wallet supports."],
  ["How long does settlement take?", "Most verified orders settle within 1–10 minutes after payment, depending on network conditions."],
  ["Why do I need to verify my account?", "Identity and payment checks protect your account, help prevent fraud, and support compliant settlement."],
  ["Can I cancel after payment?", "Contact live support immediately. Completed blockchain transfers cannot be reversed."],
  ["What are the order limits?", "The standard limit is three orders per person per day. Your account may show additional amount limits after verification."],
] as const;

function Faq() {
  return (
    <>
      <PageHero eyebrow="Help centre" title="Buying USDT: questions answered." sub="Understand rates, networks, and settlement before placing an order." />
      <div className="mx-auto max-w-3xl px-5 pb-20">
        <Accordion type="single" collapsible className="rounded-3xl border border-border bg-card/80 px-6 backdrop-blur">
          {QS.map(([q, a]) => (
            <AccordionItem key={q} value={q}>
              <AccordionTrigger className="text-left text-base md:text-lg">{q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </>
  );
}
