# Ao Cubo³ — Portal B2B do Revendedor

## O que foi implementado
- Painel inicial com identificação da empresa e condição comercial.
- Catálogo de atacado com busca por nome.
- Carrinho de atacado com validação para não misturar itens de varejo e atacado.
- Registro de solicitações de pedido no Supabase e envio do resumo pelo WhatsApp.
- Histórico de até 30 pedidos recentes.
- Área com dados cadastrais do revendedor.
- Navegação adaptada para dispositivos móveis.

## Ativar o histórico de pedidos
1. Abra o projeto no Supabase.
2. Entre em **SQL Editor**.
3. Abra e copie o conteúdo de `sql/pedidos-revendedores.sql`.
4. Execute o script uma única vez.
5. Publique os arquivos atualizados do projeto.

A tabela `pedidos_revendedores` usa Row Level Security. Cada conta autenticada só pode consultar os pedidos vinculados ao seu próprio `usuario_id`.

## Observação
O pedido é registrado como `recebido` antes de abrir o WhatsApp. O acompanhamento de etapas posteriores (aprovação, envio e conclusão) pode ser atualizado futuramente pelo painel administrativo; nesta versão, o histórico exibe o status gravado no banco.
