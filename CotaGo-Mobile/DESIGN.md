# Guia de design — App CotaGo

> **Ajuste deste repositório (decisão da equipe, 04/12/2026).** Este guia define a identidade visual, a tipografia, os componentes e as regras de acessibilidade do app. Os **dados**, porém, seguem o [CLAUDE.md](CLAUDE.md): saldo, preço, histórico e estado vêm sempre da API, e não mostramos telas, fundos, rendimentos ou posições que o backend ainda não suporta. Por isso, enquanto a API não oferecer esses recursos, ficam **fora do app**: vários fundos, gráfico de rosca, objetivos, meta do mês, relatórios por período, notificações e atendimento humano. Os componentes correspondentes devem ser criados quando o backend existir. O pagamento Pix é simulado pela API (sem QR Code real).

---

## 1. Contexto do produto

Você vai construir o front-end do **CotaGo**, um app mobile-first de investimentos criado para o hackathon da fintech **Glina (HackLab)**.

- **Missão:** permitir que qualquer pessoa compre **cotas de fundos de investimento pagando via Pix**, de forma simples, com o mínimo de burocracia.
- **Público principal:** pessoas com **55 anos ou mais**. Muitas têm pouca familiaridade com apps de investimento, enxergam pior letras pequenas e têm medo de golpes. O app precisa ser **tecnológico e dinâmico**, mas acima de tudo transmitir **seriedade, confiança e segurança**.
- **Tom:** sofisticado, maduro, calmo. Nada infantil, nada de "cassino financeiro". Linguagem em português do Brasil, direta, sem jargão. Quando um termo técnico for inevitável ("cota", "rentabilidade", "CDI"), explique em uma frase curta ou num ícone de ajuda "(?)".
- **Dados:** use dados fictícios e deixe isso evidente no código (`/mocks`). Não invente nomes de fundos reais; use nomes genéricos como "Fundo Renda Fixa Conservador", "Fundo Multimercado Moderado". *(Neste repositório: ver o ajuste no topo.)*

Se o projeto ainda não tiver stack definida, use **React + TypeScript + Vite + Tailwind CSS**, com componentes próprios, ícones da biblioteca **Lucide** e gráficos em **SVG próprio** ou **Recharts**. Se já existir uma stack, adapte-se a ela. *(Neste repositório: React Native + Expo Router + lucide-react-native.)*

---

## 2. Identidade visual (cores do Glina — use SOMENTE estas)

Crie estes tokens (CSS variables + `tailwind.config`). **Não use roxo, rosa ou lilás** da referência visual: troque tudo pela paleta abaixo.

| Token | Hex | Uso |
|---|---|---|
| `--bg` | `#F4F1EC` | Fundo do app (creme) |
| `--surface` | `#FFFFFF` | Cards e folhas (sheets) |
| `--surface-warm` | `#FAF6F1` | Cards secundários, linhas de lista alternadas |
| `--header-from` | `#F3E6DA` | Início do degradê do topo das telas |
| `--header-to` | `#E8D3C2` | Fim do degradê do topo das telas |
| `--ink` | `#231F1C` | Texto principal, botões primários, barra de navegação, botão central |
| `--ink-muted` | `#6B5B50` | Texto secundário (contraste ≥ 4.5:1 no creme) |
| `--terracotta` | `#C49A82` | Elementos decorativos, preenchimento de gráficos, botões secundários com texto escuro |
| `--terracotta-strong` | `#A26B4E` | Texto e ícones de destaque, links, progresso das barras |
| `--terracotta-deep` | `#8A5A41` | Hover/pressionado, fatia mais forte do donut |
| `--sand` | `#E5DCD2` | Bordas, divisórias, trilho das barras de progresso |
| `--positive` | `#2F7D5B` | Ganhos (+), sempre acompanhado de "+" e seta ↑ |
| `--negative` | `#B3261E` | Perdas (−), sempre acompanhado de "−" e seta ↓ |
| `--info` | `#2B5C8A` | Avisos de segurança neutros |

Regras de cor:
- Nunca comunique informação **só pela cor** (ganho/perda têm sinal, seta e texto).
- Todo texto com contraste mínimo **4.5:1** (WCAG AA). `--terracotta` (#C49A82) **não** pode ser cor de texto sobre creme ou branco; para texto use `--terracotta-strong` ou `--ink`.
- O degradê é suave e só aparece no topo das telas (de `--header-from` para `--header-to`, diagonal). Nada de degradês chamativos em outros lugares.
- Modo escuro (opcional, como no site do Glina): fundo `#1A1714`, superfície `#26211D`, texto `#F4F1EC`, terracota de destaque `#D4A98F`.

### Tipografia
- **Títulos, números grandes e logotipo:** `Exo 2` (Google Fonts), pesos 300 e 800. É a mesma família visual dos títulos do Glina.
- **Texto e interface:** `Inter`, pesos 400/500/600, com `font-variant-numeric: tabular-nums` em todos os valores em R$.
- **Tamanho mínimo de texto: 16px**; corpo padrão **18px**; rótulos pequenos nunca abaixo de 14px. Valores principais (saldo) entre 40px e 48px.
- Respeite o tamanho de fonte do sistema (use `rem`); o layout deve aguentar fonte a 200% sem quebrar nem cortar texto.

### Logotipo CotaGo
Wordmark: "**Cota**" em Exo 2 800 cor `--ink` + "go" em Exo 2 300 cor `--terracotta-strong`.
Símbolo (gráfico subindo que forma um cifrão em ângulos retos — use exatamente este SVG):

```svg
<svg viewBox="0 0 120 120" role="img" aria-label="CotaGo">
  <path d="M26 90 H80 V61 H40 V33 H70 L88 15" fill="none" stroke="#231F1C" stroke-width="11" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M72 15 H88 V31" fill="none" stroke="#231F1C" stroke-width="11" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M55 8 V19" fill="none" stroke="#A26B4E" stroke-width="11" stroke-linecap="round"/>
  <path d="M55 104 V112" fill="none" stroke="#A26B4E" stroke-width="11" stroke-linecap="round"/>
</svg>
```

### Forma e profundidade
- Cantos arredondados generosos: cards `24px`, botões em pílula (`9999px`), ícones em "tiles" de `14px`.
- Sombras muito suaves e quentes: `0 8px 24px rgba(35,31,28,0.06)`.
- Muito respiro: padding de cards 20–24px, espaçamento entre seções 32px.
- Ícones em traço (Lucide), 24px, `stroke-width: 2`. **Sem emojis.**

---

## 3. Acessibilidade e confiança para o público 55+ (obrigatório)

1. **Alvos de toque ≥ 48×48px**, com pelo menos 8px de distância entre eles.
2. **Uma ação principal por tela**, com botão grande (altura 56px), texto explícito ("Investir R$ 500 via Pix", não "Continuar").
3. **Sem gestos escondidos:** nada que dependa só de deslizar, pressionar e segurar ou de gesto de pinça. Carrosséis horizontais devem mostrar parte do próximo card e ter alternativa visível ("Ver todos").
4. **Ícones sempre com rótulo de texto**, inclusive na barra de navegação inferior.
5. **Confirmações claras** antes de qualquer movimentação de dinheiro: tela de revisão com valor, fundo, taxa (se houver) e prazo de resgate, em linguagem simples.
6. **Sinais de segurança visíveis:** selo "Ambiente seguro" com ícone de cadeado no fluxo de pagamento, nome do recebedor do Pix exibido por extenso, aviso "A CotaGo nunca pede sua senha por telefone ou WhatsApp".
7. **Feedback imediato e calmo:** estados de carregamento com texto ("Confirmando seu Pix…"), sucesso com ícone de check e resumo, erros explicando o que fazer em seguida.
8. **Animações suaves e curtas** (200–300ms, `ease-out`), respeitando `prefers-reduced-motion`. Dinâmico sem ser agitado.
9. HTML semântico: `<button>`, `<a>`, `<label>` para cada campo, `aria-label` em botões só com ícone, gráficos com descrição textual (`role="img"` + `aria-label` com os valores).
10. Botão de **ajuda humana** sempre acessível ("Falar com atendente").

---

## 4. Layout geral (inspirado na referência, com a nossa identidade)

- **Mobile-first, 390×844** como base; deve funcionar de 360px a 430px de largura e centralizar com largura máxima de 480px em telas maiores.
- **Topo de cada tela:** área com o degradê creme-terracota, contendo saudação ou título da tela, botão voltar (com texto "Voltar" ao lado da seta) e ação secundária à direita.
- **Corpo:** uma "folha" branca (`--surface`) com cantos superiores arredondados de 28px que sobe sobre o degradê, como na referência.
- **Barra de navegação inferior flutuante:** pílula clara com sombra suave, 5 posições: **Início · Carteira · [botão central] · Relatórios · Perfil**. O botão central é um círculo maior (64px) em `--ink`, com ícone de Pix/mais em creme e rótulo "Investir" abaixo. Cada item tem ícone + texto; o item ativo fica dentro de um "chip" `--sand`. *(Neste repositório, "Relatórios" vira "Extrato", com o histórico real de compras.)*

---

## 5. Componentes (crie como biblioteca reutilizável em `/components`)

Traduza os elementos da referência para estes componentes:

1. **`GreetingHeader`**: "Olá, Maria" (Exo 2 800, 28px) com a linha "Boa tarde! Seu dinheiro está protegido." (Inter 16px `--ink-muted`), avatar circular de 48px à direita e sino de notificações com rótulo acessível.

2. **`ProductCard`** (cards horizontais do topo): tile de ícone colorido 44px (fundo `--ink` ou `--terracotta`, ícone creme), nome ("Minhas cotas", "Reserva de emergência", "Objetivo: viagem"), valor em Exo 2 800 24px, **badge de variação** em pílula (`+1,2% ↑` em `--positive` sobre verde muito claro `#E6F2EC`), e botão em pílula na base ("Investir mais", "Resgatar"). Rolagem horizontal com snap, mostrando parte do próximo card.

3. **`DonutChart` + `Legend`** ("Como seu dinheiro está dividido"): anel grosso com cantos arredondados nos segmentos, pequenos ícones nos segmentos, total no centro ("Total investido" em 14px + "R$ 10.000" em Exo 2 800 32px). Use tons da paleta em escala: `--ink`, `--terracotta-deep`, `--terracotta-strong`, `--terracotta`, `--sand`. Legenda à direita (ou abaixo em telas estreitas) com ponto colorido, nome, valor e percentual. Tocar num item da legenda destaca a fatia.

4. **`ActivityList` / `TransactionItem`** ("Últimas movimentações"): ícone em tile 44px, título (16–18px, 600), subtítulo (data e "via Pix"), valor alinhado à direita com sinal (+ / −) e cor semântica. Link "Ver tudo" no cabeçalho da seção.

5. **`RadialGauge`** (o semicírculo de "risquinhos" da referência): arco com ~40 traços radiais; os traços preenchidos em `--ink`/`--terracotta-strong` e os vazios em `--sand`. No centro: rótulo ("Meta do mês") e valor grande ("R$ 5.000"). Um marcador em balão escuro aponta o valor atual ("R$ 3.420"). Animação de preenchimento ao abrir a tela. Uso: progresso da meta mensal de investimento.

6. **`SegmentedControl`** (Semanal · Mensal · Trimestral · Anual): pílula `--surface-warm` com a opção ativa em `--ink` e texto creme. Altura mínima 48px. Também na variação de 2 opções (Patrimônio · Rendimentos), como o toggle abaixo do gauge.

7. **`GoalCard` / `ProgressBar`** ("Meus objetivos"): tile de ícone, nome do objetivo, valor atual em destaque, barra de progresso grossa (10px, cantos arredondados, trilho `--sand`, preenchimento `--terracotta-strong`), valores "R$ 3.520 de R$ 12.000" e "Faltam R$ 8.480" em texto, não só na barra. Tags em pílula ("Conjunto com Jorge") quando aplicável. Botão "+" com rótulo "Novo objetivo" no cabeçalho da seção.

8. **`SectionHeader`**: título da seção (Exo 2 800, 20px) + link de ação à direita ("Ver análise").

9. **`BottomSheet`**: folha que sobe sobre o conteúdo, com puxador visível **e** botão "Fechar" escrito.

10. **`PrimaryButton` / `SecondaryButton`**: primário em `--ink` com texto creme, altura 56px, largura total; secundário com borda `--ink` 1.5px e fundo transparente; terciário em `--terracotta` com texto `--ink`.

11. **`SecurityBadge`**: pílula com cadeado + "Pagamento protegido" em `--info`.

12. **`AmountInput`**: campo de valor gigante (Exo 2 800, 44px) com teclado numérico, e chips de valores rápidos (R$ 100, R$ 500, R$ 1.000).

13. **`PixPayment`**: QR Code grande, botão "Copiar código Pix" (com feedback "Código copiado!"), contagem regressiva legível de validade, nome do recebedor e CNPJ fictício por extenso.

---

## 6. Telas a construir

1. **Início:** `GreetingHeader` → carrossel de `ProductCard` → card "Como seu dinheiro está dividido" (`DonutChart`) → "Últimas movimentações" (`ActivityList`) → barra inferior.
2. **Relatório:** topo com degradê e `RadialGauge` da meta do mês + toggle Patrimônio/Rendimentos → folha com `SegmentedControl` de período e lista de movimentações filtrada.
3. **Objetivos e carteira:** lista de `GoalCard` ("Meus objetivos") e seção "Minhas cotas" com cada fundo, quantidade de cotas, valor e variação.
4. **Fluxo "Investir via Pix"** (botão central), em etapas numeradas ("Passo 1 de 4"):
   1. Escolher o fundo: cards simples com nome, nível de risco em texto ("Risco baixo") e "Rendeu 10,2% nos últimos 12 meses (dado fictício)".
   2. Escolher o valor (`AmountInput`), mostrando quantas cotas o valor compra.
   3. Revisar: resumo em linguagem simples + `SecurityBadge`.
   4. Pagar com Pix (`PixPayment`) → tela de sucesso: "Pronto! Você comprou 12,4 cotas do Fundo X", com comprovante e botão "Voltar ao início".

---

## 7. Qualidade esperada

- Componentes isolados, tipados, com props claras e estados (padrão, pressionado, desabilitado, carregando, vazio, erro).
- Valores formatados em `pt-BR` (`Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`), datas por extenso ("4 de dezembro").
- Navegação funcional entre as telas e o fluxo de Pix simulado de ponta a ponta.
- Antes de terminar, revise cada tela comparando com as seções 2 e 3 (cores, contraste, tamanho mínimo de texto, alvos de toque e rótulos).
