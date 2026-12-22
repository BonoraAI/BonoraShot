# BonoraShot

Captura de tela com seleção e anotações para Linux, no estilo do Lightshot. [English below](#english).

![Captura com anotações](imagens/captura-pt.png)

Aperte uma tecla, a tela congela, você escolhe a área, desenha em cima e copia, salva ou imprime.

## Instalar

**Ubuntu 26.04 ou 26.10**, pelo Launchpad:

```bash
sudo add-apt-repository ppa:arthurbonora/bonorashot
sudo apt install bonorashot
```

**Debian 13 ou outra distribuição que usa `.deb`**, pelo repositório do projeto:

```bash
sudo wget -O /etc/apt/sources.list.d/bonorashot.sources https://bonoraai.github.io/BonoraShot/bonorashot.sources
sudo apt update
sudo apt install bonorashot
```

Use só uma das duas formas. Nas duas, as versões novas chegam com as atualizações do sistema. Também dá para baixar o arquivo `.deb` na página de [versões](https://github.com/BonoraAI/BonoraShot/releases).

Precisa do GNOME com Wayland e do `xdg-desktop-portal` 1.20 ou mais novo, que existe a partir do Debian 13 e do Ubuntu 25.04. Testado no Ubuntu 26.04 com GNOME 50. Outros ambientes, como KDE e Cinnamon, não foram testados.

Abra o BonoraShot pela lista de aplicativos. Na primeira vez, o GNOME pede sua autorização.

### Usar a tecla Print

A instalação não muda seus atalhos. Para usar a tecla Print, ligue a opção nas Preferências (botão direito no ícone) ou rode:

```bash
bonorashot gnome ligar      # Print abre o BonoraShot e a captura do GNOME passa para Super+Print
bonorashot gnome desligar   # devolve o atalho que estava antes
```

O comando também liga a extensão que abre a tela sem animação. Ela vale depois de sair da sessão e entrar de novo, e hoje funciona no GNOME 50. Sem ela, o app funciona do mesmo jeito, com a animação normal de janela.

**Antes de remover o pacote**, rode `bonorashot gnome desligar` para a tecla Print voltar à captura do GNOME.

## Teclas

| Tecla | Ação |
|---|---|
| Ctrl durante a seleção | Copia assim que soltar o mouse |
| Ctrl+C, Ctrl+S, Ctrl+Shift+S | Copiar, salvar direto, salvar como |
| Ctrl+A, Ctrl+Z, Ctrl+Y, Ctrl+P, Ctrl+E | Tela inteira, desfazer, refazer, imprimir, abrir em um editor |
| Ctrl+D | Abre o prnt.sc com a imagem já copiada: Ctrl+V na página envia |
| Setas, Shift+setas | Mover e redimensionar a área |
| Roda do mouse | Espessura do traço e tamanho do texto |
| Esc | Fechar |

## Privacidade

Nada sai do computador sem você pedir. Dois botões usam serviços de fora:

- **Enviar ao prnt.sc:** a imagem enviada fica **pública** para quem tiver ou adivinhar o link.
- **Buscar imagens parecidas:** a área escolhida é enviada ao **Google**.

## Sem ligação com o Lightshot

O BonoraShot é um projeto independente, sem vínculo com o Lightshot, o prnt.sc ou a Skillbrains. Foi escrito do zero a partir do comportamento público do programa e não usa código nem imagens dele.

## Desenvolver

```bash
make check                                   # testes rápidos
testes/rodar.sh /tmp/imagens principal       # abre o app em um GNOME isolado e usa mouse e teclado de teste
make deb                                     # gera o pacote na pasta dist/ (precisa do debhelper)
sudo make install PREFIX=/usr/local          # instala sem pacote
```

Os cenários ficam em `testes/cenarios/`. Eles precisam do `gnome-shell` 50 e do `python3-pil`. O cenário `botoes` usa também o Chrome e envia uma imagem de teste ao Google.

## English

BonoraShot is a screenshot tool for GNOME on Wayland: freeze the screen, pick an area, annotate it, then copy, save or print. The interface is available in Portuguese and English.

![Annotated capture](imagens/captura.png)

- **Install:** on Ubuntu, `sudo add-apt-repository ppa:arthurbonora/bonorashot && sudo apt install bonorashot`. On Debian 13, use the [project repository](https://bonoraai.github.io/BonoraShot/). A `.deb` is also in [releases](https://github.com/BonoraAI/BonoraShot/releases). It needs `xdg-desktop-portal` 1.20 or newer (Debian 13, Ubuntu 25.04 or later). Tested on Ubuntu 26.04 with GNOME 50.
- **Print key:** installing does not change your shortcuts. Turn it on in Preferences or run `bonorashot gnome on`. Run `bonorashot gnome off` before removing the package.
- **Privacy:** nothing leaves your computer unless you ask. Images uploaded to prnt.sc become **public**. The search button sends the selected area to **Google**.
- **Not affiliated** with Lightshot, prnt.sc or Skillbrains. Written from scratch, with none of their code or artwork.

## Licença

[GPL-3.0-or-later](COPYING). Os dados da loja (`metainfo.xml`) são CC0-1.0.
