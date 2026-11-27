# D20 — Sorteador 3D de Nichos

Aplicação React + Vite com um icosaedro real de 20 faces feito em Three.js. Cada triângulo recebe uma textura própria gerada no navegador, com um dos 20 nichos. O lançamento escolhe o resultado antes da animação e calcula o quaternion final a partir da face selecionada e da orientação atual da câmera.

## Requisitos

- Node.js 20.19+ ou 22.12+.
- npm (instalado junto com o Node.js).
- Navegador com suporte a WebGL.

## Executar no Windows / VS Code

1. Extraia a pasta `d20-sorteador`.
2. Abra essa pasta no VS Code (`Arquivo > Abrir Pasta`).
3. Abra o terminal integrado (`Terminal > Novo Terminal`). Confirme que o terminal está dentro da pasta do projeto.
4. Confira a instalação do Node.js:

   ```powershell
   node -v
   npm -v
   ```

5. Instale as dependências (é necessário estar conectado à internet nesta primeira instalação):

   ```powershell
   npm install
   ```

6. Inicie o site:

   ```powershell
   npm run dev
   ```

7. Abra o endereço exibido pelo Vite, normalmente `http://localhost:5173`.

Para encerrar o servidor, volte ao terminal e pressione `Ctrl + C`.

## Testes e build

```powershell
npm test
npm run build
```

`npm test` verifica os 20 nichos, a ausência de duplicações, o sorteio uniforme por rejection sampling e o alinhamento geométrico das 20 faces à câmera. `npm run build` gera a versão de produção na pasta `dist`.

## Como funciona

- **Geometria:** `THREE.IcosahedronGeometry` em nível 0, com 20 triângulos.
- **Inscrições:** cada face tem geometria, UV e `CanvasTexture` exclusivos; o nome faz parte da superfície 3D, não de uma lista HTML sobreposta.
- **Sorteio:** `crypto.getRandomValues` com rejection sampling evita viés de módulo na seleção dos 20 resultados.
- **Animação:** GSAP controla elevação, queda acelerada, rotação em três eixos, impacto, quique e alinhamento final.
- **Precisão:** a orientação final é calculada pela base local da face vencedora e pela orientação da câmera. O mesmo índice alimenta a faceta destacada e o texto do resultado.
- **Interação:** arraste o dado com o mouse ou toque antes de lançar; a rotação manual fica bloqueada durante o sorteio.
- **Acessibilidade:** a preferência `prefers-reduced-motion` reduz o lançamento a um alinhamento curto, sem alterar o resultado.
- **Backend:** não existe. O sorteio acontece inteiramente no navegador.

## Estrutura

```text
d20-sorteador/
├── index.html
├── package.json
├── vite.config.js
├── README.md
├── scripts/
│   ├── verify-data.mjs
│   └── verify-d20.mjs
└── src/
    ├── App.jsx
    ├── main.jsx
    ├── styles.css
    ├── data/niches.js
    ├── logic/
    │   ├── faceOrientation.js
    │   ├── random.js
    │   └── random.test.js
    └── three/
        ├── createD20.js
        └── faceTexture.js
```
