export const mint = "#4ABB85";
export const ink = "#14211b";
export const canvas = "#0B0F14";

export const cardStyle = {
  background: "#ffffff",
  color: ink,
  borderRadius: 28,
  padding: "28px 24px",
  boxShadow: "0 18px 50px rgba(0,0,0,0.28)",
};

export const buttonStyle = (selected = false) => ({
  width: "100%",
  textAlign: "left",
  borderRadius: 16,
  border: `1.5px solid ${selected ? mint : "#d7e4dc"}`,
  background: selected ? "#e8f7ef" : "#ffffff",
  color: ink,
  padding: "14px 16px",
  fontWeight: 650,
  cursor: "pointer",
});

export const primaryStyle = {
  border: "none",
  borderRadius: 999,
  background: mint,
  color: "#072116",
  fontWeight: 750,
  padding: "14px 22px",
  cursor: "pointer",
};

export const quietStyle = {
  border: "none",
  background: "transparent",
  color: "#ffffff",
  fontWeight: 700,
  cursor: "pointer",
  padding: "10px 4px",
};

export function moneyText(value) {
  if (value == null || value === "" || !Number.isFinite(Number(value))) return "";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: Number(value) % 1 === 0 ? 0 : 2,
  }).format(Number(value));
}

export function parseMoney(text) {
  const cleaned = String(text ?? "").replace(/[$,\s]/g, "").replace(/\u2212/g, "-").replace(/^\((.*)\)$/, "-$1");
  if (cleaned === "" || cleaned === "-" || cleaned === ".") return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}
