import { z } from "zod";

/** Form verisindeki "false"/"0" metinlerini doğru çevirir (z.coerce.boolean "false"ı true yapar). */
export const formBoolean = () =>
  z.preprocess((value) => {
    if (typeof value !== "string") return value;
    const text = value.trim().toLowerCase();
    if (["true", "1", "on", "yes"].includes(text)) return true;
    if (["false", "0", "off", "no", ""].includes(text)) return false;
    return value;
  }, z.boolean());

export default formBoolean;
