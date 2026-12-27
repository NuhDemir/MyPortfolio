import mongoose from "mongoose";

const subscriberSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, "E-posta adresi zorunludur"],
      unique: true,
      trim: true,
      lowercase: true,
      match: [
        /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/,
        "Lütfen geçerli bir e-posta adresi girin",
      ],
    },
    status: {
      type: String,
      enum: ["pending", "subscribed", "unsubscribed"],
      default: "pending",
    },
    source: {
      type: String,
      default: "website",
    },
    ipAddress: {
      type: String,
    },
    // Double opt-in: onaylanana kadar status "pending" kalır
    confirmationToken: {
      type: String,
      default: null,
      index: true,
    },
    confirmationExpires: {
      type: Date,
      default: null,
    },
    subscribedAt: Date,
    lastCampaignId: String,
    unsubscribedAt: Date,
    // E-posta alt bilgisindeki çıkış bağlantısı için
    unsubscribeToken: {
      type: String,
      default: null,
      index: true,
    },
  },
  { timestamps: true }
);

export const SubscriberModel = mongoose.model("Subscriber", subscriberSchema);
export default SubscriberModel;
