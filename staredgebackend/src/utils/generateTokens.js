const jwt = require("jsonwebtoken");
const TOKEN_CONFIG = require("../config/token");

const generateAccessToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role, email: user.email },
    TOKEN_CONFIG.access.secret(),
    { expiresIn: TOKEN_CONFIG.access.expiry() }
  );
};

const generateRefreshToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role },
    TOKEN_CONFIG.refresh.secret(),
    { expiresIn: TOKEN_CONFIG.refresh.expiry() }
  );
};

const setTokenCookies = (res, accessToken, refreshToken) => {
  const isProduction = process.env.NODE_ENV === "production";

  res.cookie(
    TOKEN_CONFIG.cookies.accessToken.name,
    accessToken,
    TOKEN_CONFIG.cookies.accessToken.options(isProduction)
  );

  res.cookie(
    TOKEN_CONFIG.cookies.refreshToken.name,
    refreshToken,
    TOKEN_CONFIG.cookies.refreshToken.options(isProduction)
  );
};

const clearTokenCookies = (res) => {
  const isProduction = process.env.NODE_ENV === "production";

  res.clearCookie(TOKEN_CONFIG.cookies.accessToken.name, {
    path: "/",
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
  });

  res.clearCookie(TOKEN_CONFIG.cookies.refreshToken.name, {
    path: "/",
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
  });
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  setTokenCookies,
  clearTokenCookies,
};
