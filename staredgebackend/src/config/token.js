// JWT + cookie configuration. Mirrors the mainstaredge auth setup:
//  - short-lived access token (readable by the client, sent as Bearer + cookie)
//  - long-lived refresh token (httpOnly cookie, rotated on refresh)
const TOKEN_CONFIG = {
  access: {
    secret: () => process.env.ACCESS_TOKEN_SECRET,
    expiry: () => process.env.ACCESS_TOKEN_EXPIRY || "15m",
  },
  refresh: {
    secret: () => process.env.REFRESH_TOKEN_SECRET,
    expiry: () => process.env.REFRESH_TOKEN_EXPIRY || "7d",
  },
  cookies: {
    accessToken: {
      name: "access_token",
      options: (isProduction) => ({
        httpOnly: false, // readable by the frontend so it can attach the Bearer header
        secure: isProduction,
        sameSite: isProduction ? "none" : "lax",
        maxAge: 15 * 60 * 1000, // 15 minutes
        path: "/",
      }),
    },
    refreshToken: {
      name: "refresh_token",
      options: (isProduction) => ({
        httpOnly: true, // never exposed to JS
        secure: isProduction,
        sameSite: isProduction ? "none" : "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        path: "/",
      }),
    },
  },
};

module.exports = TOKEN_CONFIG;
