# Bingo de Natal

Sorteador de bingo em 3D para Windows, feito para a noite de Natal em família. O globo gira, a bola revela primeiro a letra e depois o número, e uma voz anuncia cada um.

![Tela de abertura com o globo e a árvore](docs/abertura.jpg)
![Revelação do número 24 em 3D](docs/numero.jpg)

## Baixar e jogar

1. Baixe o [**Bingo-de-Natal.exe**](https://github.com/geandreac/bingo-natal/releases/latest/download/Bingo-de-Natal.exe) (104 MB, Windows de 64 bits).
2. Abra com dois cliques. Não precisa instalar, e depois de baixado funciona sem internet.
3. Se aparecer o aviso azul do Windows, clique em **Mais informações** e em **Executar assim mesmo**. Ele aparece porque o app não tem assinatura digital.

O app sorteia e mostra os números. As cartelas são por sua conta.

| Tecla | O que faz |
|---|---|
| Espaço | Sorteia |
| R | Repete a última bola |
| B | Bingo! |
| M | Liga e desliga o som |
| F11 | Tela cheia (Esc sai) |

B: 1 a 15 · I: 16 a 30 · N: 31 a 45 · G: 46 a 60 · O: 61 a 75

## Para mexer no código

```
npm install
npm start      # abre o jogo
npm test       # testa as regras do sorteio
npm run exe    # gera saida/Bingo de Natal.exe
```

`python build-voz.py` gera as falas de novo e precisa do pacote `edge-tts` e de internet.

Feito com [Electron](https://www.electronjs.org/) e [three.js](https://threejs.org/) (MIT). Fontes Alfa Slab One e Archivo (OFL). As licenças da three.js e das fontes estão em `app/lib`.
