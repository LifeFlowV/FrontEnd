import { z } from 'zod';

// O zod 4 tenta montar as validações com `new Function`, que a política de segurança do site (vercel.json) não
// permite; a tentativa apareceria como violação no navegador. Precisa rodar antes de qualquer esquema ser criado.
z.config({ jitless: true });
