import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });
// Os testes nunca tocam o banco de desenvolvimento.
process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
process.env.FIRMA_SECRET ||= 'segredo-de-teste-com-mais-de-32-caracteres!!';
