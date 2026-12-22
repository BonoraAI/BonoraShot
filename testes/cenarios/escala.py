# Tela com ampliação de 2x: a imagem precisa sair com todos os pontos reais.
D = 'org.gnome.Mutter.DisplayConfig'
serial, mons, logicos, _ = chamar(D, '/org/gnome/Mutter/DisplayConfig', D, 'GetCurrentState')
con, modo = mons[0][0][0], mons[0][1][0][0]
chamar(D, '/org/gnome/Mutter/DisplayConfig', D, 'ApplyMonitorsConfig', GLib.Variant('(uua(iiduba(ssa{sv}))a{sv})', (serial, 1, [(0, 0, 2.0, 0, True, [(con, modo, {})])], {})))
time.sleep(1.5); ok('escala 2x', ev('global.display.get_monitor_scale(0)') == 2)
ok('abre', abrir()); j = telas(); arrastar(200, 100, 600, 350); foto('e1-escala')
tecla('Control_L', 'c'); esperar(lambda: not telas()); area_transferencia(f'{IMG}/e2-copiada.png')
print('  copiada:', tam(f'{IMG}/e2-copiada.png'))
ok('copia nos pontos reais', tam(f'{IMG}/e2-copiada.png') == (800, 500))
