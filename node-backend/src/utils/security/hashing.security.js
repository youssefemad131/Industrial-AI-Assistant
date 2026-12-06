import bcrypt from "bcryptjs";
export const generateHash = ({ plaintext = "", saltRound = process.env.SALT || 12 } = {}) =>
  bcrypt.hashSync(plaintext, Number(saltRound));
export const compareHash = ({ plaintext = "", hashPassword = "" } = {}) =>
  bcrypt.compareSync(plaintext, hashPassword);
