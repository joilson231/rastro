# Rastro

App de corrida e pedal, preto e verde, que roda no iPhone pelo Safari e fica com ícone na Tela de Início.
Seus treinos ficam salvos só no próprio iPhone.

## Colocar no ar (uma vez só, de graça)

O iPhone só libera o GPS para sites com `https`. O GitHub Pages dá isso de graça.

1. Crie uma conta em <https://github.com> (se ainda não tiver).
2. Clique em **New repository**. Nome: `rastro`. Deixe **Public**. Clique em **Create repository**.
3. Na página do repositório, clique em **uploading an existing file**.
4. Arraste para lá **todo o conteúdo desta pasta**, menos as pastas `docs`, `tests`, `scripts`, `.superpowers` e o arquivo `package.json`. Esses são só para desenvolvimento e podem ficar de fora.
5. Clique em **Commit changes**.
6. Vá em **Settings → Pages**. Em **Branch**, escolha `main` e a pasta `/ (root)`. Clique em **Save**.
7. Espere 1 ou 2 minutos. O endereço vai aparecer no topo da página, algo como
   `https://SEU-USUARIO.github.io/rastro/`.

## Instalar no iPhone

1. Abra o endereço no **Safari** (precisa ser o Safari).
2. Toque no botão **Compartilhar** (o quadrado com a seta para cima).
3. Toque em **Adicionar à Tela de Início** e depois em **Adicionar**.
4. Abra o Rastro pelo ícone novo. Na primeira gravação, permita a localização.

Se o iPhone não pedir a localização, libere em
**Ajustes → Privacidade → Serviços de Localização → Sites do Safari → Durante o Uso**.

## Dicas para gravar

- A tela fica acesa durante o treino. Isso é necessário, porque o iPhone pausa o GPS de apps da web quando a tela apaga.
- Para não tocar na tela sem querer, ative o **Acesso Guiado** em **Ajustes → Acessibilidade → Acesso Guiado**.
  Durante o treino, clique 3 vezes no botão de início para travar a tela. Clique 3 vezes de novo para sair.
- Nas opções do Acesso Guiado, deixe o **Bloqueio Automático** em **Nunca**.
- Quer testar com a tela apagada? Ligue **Você → Ajustes → Tentar gravar com a tela apagada**.
  Faça uma volta curta para testar. No fim, o app mostra se o GPS parou em algum trecho.
- Exporte um **backup** de vez em quando (**Você → Backup → Exportar**) e guarde o arquivo no app Arquivos ou no iCloud Drive.

## Atualizar o app

Envie os arquivos novos para o mesmo repositório, como no passo 3. Depois, no `sw.js`, troque
`rastro-v1` por `rastro-v2` (v3, v4…) para o iPhone baixar a versão nova.
Feche o app e abra de novo, duas vezes.

## Para desenvolvedores

- `npm test`: roda os testes da lógica (`js/core`).
- `node scripts/serve.mjs 8080`: servidor local em <http://localhost:8080>.
- `node scripts/make-assets.mjs`: gera de novo os ícones e o áudio quase mudo.
- Mapa: © colaboradores do OpenStreetMap. Biblioteca de mapas: Leaflet (BSD-2). O vídeo que mantém a tela acesa vem do NoSleep.js (MIT).
