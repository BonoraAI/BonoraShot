# Antes de sair da sessão, a extensão ainda não está ligada: o app precisa funcionar mesmo assim.
ok('Print abre sem a extensao', abrir()); j = telas(); ok('com foco', j and j[0]['foco'], j)
arrastar(400, 300, 900, 600); tecla('Control_L', 'c'); ok('copia', esperar(lambda: not telas()) and area_transferencia(f'{T}/c.png')[1] > 0)
subprocess.Popen(['gnome-text-editor'], stdout=log, stderr=log); time.sleep(5)
ok('abre com outra janela em foco', abrir()); j = telas(); ok('fica na frente e com foco', j and j[0]['foco'], j); foto('s1-sobre-editor'); tecla('Escape')
ok('fechou', esperar(lambda: not telas()))
