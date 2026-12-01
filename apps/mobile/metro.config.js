// Metro con caché separada por cliente (C-51, D5).
// En web, babel-preset-expo inlinea el manifiesto (con `extra.cliente`) en el código transformado;
// sin esto, dos clientes compartirían la caché y uno podría verse con la marca del otro.
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
config.cacheVersion = `cliente:${process.env.APP_CLIENTE ?? "desarrollo-norte"}`;

module.exports = config;
