# Gera as imagens do README e da loja, com um fundo inventado.
from PIL import Image, ImageDraw, ImageFont
f = Image.new('RGB', (1920, 1080)); d = ImageDraw.Draw(f)
for y in range(1080): d.line([(0, y), (1920, y)], fill=(28 + y // 30, 34 + y // 40, 58 + y // 20))
def fonte(n): return ImageFont.truetype(sh('fc-match', '-f', '%{file}', 'Ubuntu Sans'), n)
d.rounded_rectangle((420, 200, 1500, 880), 22, fill=(250, 250, 252)); d.text((470, 235), 'Visitas por mês' if os.environ['LANG'].startswith('pt') else 'Visits per month', font=fonte(38), fill=(40, 40, 50))
for i, v in enumerate([120, 165, 150, 230, 290, 420]):
    x = 500 + i * 165; d.rounded_rectangle((x, 800 - v, x + 100, 800), 10, fill=(255, 148, 64) if i == 5 else (120, 150, 210))
    d.text((x + 50, 832), str(i + 1), font=fonte(24), fill=(90, 90, 100), anchor='mm')
f.save(f'{T}/fundo.png')
for k in ('picture-uri', 'picture-uri-dark'): sh('gsettings', 'set', 'org.gnome.desktop.background', k, f'file://{T}/fundo.png')
sh('gsettings', 'set', 'org.gnome.shell', 'disabled-extensions', "['ubuntu-dock@ubuntu.com']"); time.sleep(2.5)
abrir(); arrastar(440, 215, 1490, 865)
B = {n: (1490 + 29, 865 - 286 + 28 + i * 34) for i, n in enumerate(['lapis', 'linha', 'seta', 'retangulo', 'marcador', 'texto', 'cor', 'desfazer'])}
clicar(*B['retangulo']); arrastar(1310, 365, 1440, 812)
clicar(*B['seta']); arrastar(1090, 330, 1290, 395)
clicar(*B['texto']); clicar(960, 320); digitar('recorde' if os.environ['LANG'].startswith('pt') else 'record'); clicar(700, 420)
ponteiro(1700, 1000); time.sleep(.6); foto('captura'); ok('tela aberta', telas())
tecla('Escape'); ok('fechou', esperar(lambda: not telas())); sh('bonorashot', 'preferencias'); time.sleep(2); foto('preferencias'); ok('preferencias', janelas())
