-- Ao Cubo³ Portal — migração de segurança e pedidos
-- Execute no SQL Editor do Supabase em ambiente de produção somente após backup.
-- Esta migração preserva registros existentes e não altera administradores cadastrados.

BEGIN;

ALTER TABLE public.modelos
  ADD COLUMN IF NOT EXISTS somente_admin boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS preco_revenda numeric;

-- MODEL0S: remover políticas permissivas antigas que concediam poder administrativo
DROP POLICY IF EXISTS "admin edita" ON public.modelos;
DROP POLICY IF EXISTS "admin exclui" ON public.modelos;
DROP POLICY IF EXISTS "admin insere" ON public.modelos;
DROP POLICY IF EXISTS "admin ve tudo" ON public.modelos;
DROP POLICY IF EXISTS "ver publicados" ON public.modelos;

CREATE POLICY "modelos_admin_select" ON public.modelos
  FOR SELECT TO authenticated USING (public.eh_admin());

CREATE POLICY "modelos_public_select" ON public.modelos
  FOR SELECT TO anon, authenticated
  USING (
    somente_admin = false
    AND (publico = true OR destaque = true OR mais_vendido = true)
  );

-- Revendedores ativos podem consultar modelos comerciais disponíveis, não exclusivos do admin.
CREATE POLICY "modelos_revendedor_select" ON public.modelos
  FOR SELECT TO authenticated
  USING (
    somente_admin = false
    AND disponivel = true
    AND EXISTS (
      SELECT 1 FROM public.revendedores r
      WHERE lower(r.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
        AND r.ativo = true
    )
  );

CREATE POLICY "modelos_admin_insert" ON public.modelos
  FOR INSERT TO authenticated WITH CHECK (public.eh_admin());
CREATE POLICY "modelos_admin_update" ON public.modelos
  FOR UPDATE TO authenticated USING (public.eh_admin()) WITH CHECK (public.eh_admin());
CREATE POLICY "modelos_admin_delete" ON public.modelos
  FOR DELETE TO authenticated USING (public.eh_admin());

-- A função respeita as mesmas regras do catálogo; SECURITY INVOKER mantém RLS aplicável.
CREATE OR REPLACE FUNCTION public.modelo_por_id(p_id uuid)
RETURNS SETOF public.modelos
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, auth
AS $function$
  SELECT m.*
  FROM public.modelos m
  WHERE m.id = p_id;
$function$;

GRANT EXECUTE ON FUNCTION public.modelo_por_id(uuid) TO anon, authenticated;

-- PEDIDOS: revendedor consulta os próprios; administrador consulta todos e atualiza status.
DROP POLICY IF EXISTS "Revendedor consulta seus pedidos" ON public.pedidos_revendedores;
DROP POLICY IF EXISTS "Revendedor registra seus pedidos" ON public.pedidos_revendedores;
DROP POLICY IF EXISTS "pedidos_admin_select" ON public.pedidos_revendedores;
DROP POLICY IF EXISTS "pedidos_admin_update" ON public.pedidos_revendedores;

CREATE POLICY "Revendedor consulta seus pedidos" ON public.pedidos_revendedores
  FOR SELECT TO authenticated USING (usuario_id = auth.uid());
CREATE POLICY "Revendedor registra seus pedidos" ON public.pedidos_revendedores
  FOR INSERT TO authenticated
  WITH CHECK (usuario_id = auth.uid() AND status = 'recebido');
CREATE POLICY "pedidos_admin_select" ON public.pedidos_revendedores
  FOR SELECT TO authenticated USING (public.eh_admin());
CREATE POLICY "pedidos_admin_update" ON public.pedidos_revendedores
  FOR UPDATE TO authenticated
  USING (public.eh_admin()) WITH CHECK (public.eh_admin());

COMMIT;

-- Verificação pós-migração:
-- SELECT column_name FROM information_schema.columns
-- WHERE table_schema='public' AND table_name='modelos' AND column_name='somente_admin';
-- SELECT tablename, policyname, cmd, qual, with_check FROM pg_policies
-- WHERE schemaname='public' AND tablename IN ('modelos','pedidos_revendedores');
