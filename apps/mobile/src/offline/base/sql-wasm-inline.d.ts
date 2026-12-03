// sql.js trae tipos solo para su entrada principal; la versión con el wasm embebido expone la misma función.
declare module "sql.js/dist/sql-wasm-inline.js" {
  import initSqlJs from "sql.js";
  export default initSqlJs;
}
