# Rastro — app web de corrida e pedal (design)

Data: 2026-12-03

## Intenção
O usuário tem um iPhone 8 (iOS 16.7.16). O Strava não roda mais nele. Ele quer um app próprio para gravar corrida e pedal, com os recursos que seriam "Pro" liberados, visual preto e verde com organização parecida com a do Strava, sem pagar nada e sem manutenção periódica (nada de reassinar a cada 7 dias).

## Restrições
- iOS 16.7.16: TrollStore fora; sideload expira em 7 dias; jailbreak exige tirar a senha. O usuário recusou todos → **app web (PWA)** adicionado à Tela de Início.
- Safari congela a página com tela apagada → GPS para. Solução: tela acesa (brilho baixo, Acesso Guiado contra toques) + modo experimental de áudio silencioso + preenchimento de buracos.
- Sem Web Bluetooth no iOS → sem monitor cardíaco.
- Geolocalização exige HTTPS → hospedagem gratuita (GitHub Pages).
- Dados só no aparelho (IndexedDB). PWA instalada não sofre a limpeza de 7 dias do Safari.

## Abordagens consideradas
1. App nativo + AltStore/Sideloadly — grava com tela apagada, mas expira a cada 7 dias. Recusado.
2. App nativo + conta Apple paga (TestFlight) — US$ 99/ano. Recusado.
3. **PWA (escolhida)** — grátis, link, não expira; grava só com a tela acesa (com modo experimental para tela apagada).

## Objetivos
- Gravar: escolha **Corrida ou Pedal** a cada treino (sem padrão). Tempo, distância, ritmo (corrida) / velocidade (pedal), mapa ao vivo, auto-pausa, voz a cada km.
- Tela sempre acesa durante a gravação (vídeo invisível em loop / Wake Lock), interface de gravação com fundo preto e números grandes.
- Modo experimental "tentar gravar com tela apagada" (áudio silencioso em loop), com relatório de buracos no fim do treino; buracos preenchidos em linha reta.
- Recursos "Pro": análise (gráficos de ritmo/velocidade e altimetria, parciais por km, zonas), recordes pessoais (corrida: 1 km, 5 km, 10 km, 21 km, mais longo; pedal: 10 km, 40 km, mais longo, maior velocidade média), metas semanais/mensais por esporte, mapa de calor, rotas desenhadas e seguidas, segmentos com ranking pessoal, fantasma (comparar com melhor esforço no mesmo segmento/rota), evolução semanal.
- Backup: exportar/importar JSON e exportar GPX por treino.
- Abas: Início (feed de treinos) · Mapas (calor, rotas, segmentos) · Gravar · Você (estatísticas, recordes, metas, ajustes).
- Visual: fundo preto, verde neon de destaque, estrutura e densidade parecidas com o Strava, sem usar nome, logo ou laranja do Strava.

## Não-objetivos
- Social, ranking com outras pessoas, contas, servidor.
- Monitor cardíaco / sensores Bluetooth.

## Anti-objetivos
- Perder um treino gravado (salvar progresso continuamente durante a gravação).
- Exigir instalação via PC ou renovação periódica.

## Decisões técnicas (escolha do Claude)
- HTML/CSS/JS puro, sem etapa de build (facilita publicar no GitHub Pages).
- Leaflet + tiles escuros CARTO (OpenStreetMap). Gráficos em SVG próprio.
- IndexedDB para treinos/rotas/segmentos; service worker para abrir offline.
- `speechSynthesis` para a voz.

## Deixado para quem constrói
Layout fino de cada tela, filtragem de ruído do GPS, algoritmo de detecção de segmentos, cálculo de zonas.
