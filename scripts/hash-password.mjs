// Gera o hash bcrypt da senha de cancelamento.
// Uso:  node scripts/hash-password.mjs "sua-senha"
// Copie o hash para a variável de ambiente ADMIN_PASSWORD_HASH na Vercel.
// A senha em texto claro NUNCA vai para o código, para o git nem para a Vercel.

import bcrypt from 'bcryptjs';

const password = process.argv[2];
if (!password) {
  console.error('Uso: node scripts/hash-password.mjs "sua-senha"');
  process.exit(1);
}
if (password.length < 6) {
  console.error('A senha deve ter pelo menos 6 caracteres.');
  process.exit(1);
}

const hash = await bcrypt.hash(password, 12);
console.log('Copie este hash para a variável ADMIN_PASSWORD_HASH na Vercel:');
console.log(hash);
