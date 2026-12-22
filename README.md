# Portal Ao Cubo³ — versão corrigida

## Configuração

1. Instale Node.js 20.19+ ou 22.12+.
2. Copie `.env.example` para `.env`.
3. Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_KEY` com a URL e a chave pública/anon do projeto Supabase. Nunca use `service_role` no frontend.
4. Execute `npm install` e `npm run dev`.

## Migração Supabase

O arquivo `sql/01-seguranca-e-funcionalidades.sql` adiciona a flag `somente_admin`, corrige políticas de modelos e habilita leitura/atualização administrativa de pedidos. Faça backup e revise o SQL antes de executar.

A função `revendedor_por_token` continua acessível anonimamente para não quebrar os links de convite existentes. O token deve ser tratado como credencial secreta e os convites devem ser renovados após o cadastro.

## Alterações incluídas

- Hashes de abas internas deixam de provocar recarga da aplicação; rotas `#/...` continuam recarregando para trocar de página.
- Cadastro e listagem administrativa de modelos incluem `somente_admin`.
- Catálogo do revendedor filtra modelos exclusivos e a política RLS impede a leitura desses registros.
- Painel Admin lista pedidos de revendedores e permite atualizar o status.
- Ajustes adicionais para exibição mobile do catálogo e dos pedidos.

## Observações

- O WhatsApp abre com uma mensagem preparada; o portal não consegue confirmar que a mensagem foi enviada ou entregue.
- O projeto depende das tabelas e funções existentes descritas no diagnóstico. O SQL não cria nem remove contas de administrador.
