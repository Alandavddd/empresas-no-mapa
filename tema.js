// Aplica o tema antes da primeira pintura, para a tela não piscar.
;(() => {
  let tema = null
  try { tema = localStorage.getItem('tema') } catch {}
  if (tema !== 'claro' && tema !== 'escuro')
    tema = 'escuro'
  document.documentElement.dataset.tema = tema
})()
