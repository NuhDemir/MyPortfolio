import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
    match: [
      /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
      "Geçerli bir email adresi giriniz",
    ],
  },
  password: {
    type: String,
    required: true,
    minlength: 6,
  },
  role: {
    type: String,
    enum: ["admin", "user"],
    default: "user",
  },
  profile: {
    firstName: {
      type: String,
      trim: true,
    },
    lastName: {
      type: String,
      trim: true,
    },
    avatar: {
      type: String,
    },
    bio: {
      type: String,
      maxlength: 500,
    },
    phone: {
      type: String,
      trim: true,
    },
    website: {
      type: String,
      trim: true,
    },
    location: {
      type: String,
      trim: true,
    },
  },
  preferences: {
    theme: {
      type: String,
      enum: ["light", "dark"],
      default: "light",
    },
    language: {
      type: String,
      enum: ["tr", "en"],
      default: "tr",
    },
    notifications: {
      email: {
        type: Boolean,
        default: true,
      },
      browser: {
        type: Boolean,
        default: true,
      },
    },
    timezone: {
      type: String,
      default: "Europe/Istanbul",
    },
  },
  lastLogin: {
    type: Date,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  emailVerified: {
    type: Boolean,
    default: false,
  },
  emailVerificationToken: {
    type: String,
  },
  passwordResetToken: {
    type: String,
  },
  passwordResetExpires: {
    type: Date,
  },
  loginAttempts: {
    type: Number,
    default: 0,
  },
  lockUntil: {
    type: Date,
  },
  // Tüm eski JWT'leri tek hamlede geçersiz kılmak için ("tüm cihazlardan çık",
  // şifre/rol değişimi). Token payload'ındaki `v` ile karşılaştırılır.
  tokenVersion: {
    type: Number,
    default: 0,
  },
  twoFactor: {
    enabled: {
      type: Boolean,
      default: false,
    },
    // AES-256-GCM ile şifrelenmiş base32 TOTP secret (SecretBox)
    secret: {
      type: String,
      default: null,
    },
    // enable adımını doğrulamak bekleyen secret (şifreli)
    pendingSecret: {
      type: String,
      default: null,
    },
    // Kullanım anında tüketilen yedek kodlar (bcrypt hash)
    recoveryCodes: {
      type: [String],
      default: [],
    },
  },
  // WebAuthn passkey'leri: credentialId (base64url) + JWK + sayaç
  webAuthnCredentials: {
    type: [
      {
        _id: false,
        credentialId: { type: String, required: true },
        publicKeyJwk: { type: String, required: true },
        counter: { type: Number, default: 0 },
        transports: { type: [String], default: [] },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    default: [],
  },
  // Kayıt challenge'ı (options → verify arasında; verify'da tüketilir)
  webauthnChallenge: {
    type: String,
    default: null,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

userSchema.virtual("profile.fullName").get(function () {
  if (this.profile.firstName && this.profile.lastName) {
    return `${this.profile.firstName} ${this.profile.lastName}`;
  }
  return this.profile.firstName || this.profile.lastName || this.username;
});

userSchema.virtual("isLocked").get(function () {
  return !!(this.lockUntil && this.lockUntil > Date.now());
});

userSchema.index({ role: 1 });
userSchema.index({ isActive: 1 });
userSchema.index({ createdAt: -1 });

userSchema.pre("save", function (next) {
  this.updatedAt = Date.now();
  next();
});

userSchema.methods.incLoginAttempts = function () {
  if (this.lockUntil && this.lockUntil < Date.now()) {
    return this.updateOne({
      $unset: {
        lockUntil: 1,
      },
      $set: {
        loginAttempts: 1,
      },
    });
  }

  const updates = { $inc: { loginAttempts: 1 } };

  if (this.loginAttempts + 1 >= 5 && !this.isLocked) {
    updates.$set = {
      lockUntil: Date.now() + 2 * 60 * 60 * 1000,
    };
  }

  return this.updateOne(updates);
};

userSchema.methods.resetLoginAttempts = function () {
  return this.updateOne({
    $unset: {
      loginAttempts: 1,
      lockUntil: 1,
    },
  });
};

export const UserModel =
  mongoose.models.User || mongoose.model("User", userSchema);

export default UserModel;
