function novoElemento(tagName, className) {
    const elem = document.createElement(tagName)
    elem.className = className
    return elem
}

const DIFICULDADES = {
    facil: {
        nome: 'Fácil',
        abertura: 260,
        espaco: 480,
        deslocamento: 2.5,
        gravidade: 0.30,
        forcaPulo: 7.0,
        velocidadePassaro: 0.90,
        margemColisao: 10
    },
    medio: {
        nome: 'Médio',
        abertura: 235,
        espaco: 445,
        deslocamento: 3.0,
        gravidade: 0.35,
        forcaPulo: 7.0,
        velocidadePassaro: 1.15,
        margemColisao: 7
    },
    dificil: {
        nome: 'Difícil',
        abertura: 205,
        espaco: 365,
        deslocamento: 3.5,
        gravidade: 0.35,
        forcaPulo: 7.0,
        velocidadePassaro: 1.15,
        margemColisao: 6
    }
}

// Gerador de sons via Web Audio API (não precisa de arquivos externos)
const Som = {
    ctx: null,
    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)()
        }
    },
    tocar(tipo) {
        this.init()
        const osc = this.ctx.createOscillator()
        const gain = this.ctx.createGain()
        osc.connect(gain)
        gain.connect(this.ctx.destination)

        const agora = this.ctx.currentTime

        if (tipo === 'pulo') {
            osc.type = 'sine'
            osc.frequency.setValueAtTime(320, agora)
            osc.frequency.exponentialRampToValueAtTime(600, agora + 0.1)
            gain.gain.setValueAtTime(0.15, agora)
            gain.gain.exponentialRampToValueAtTime(0.01, agora + 0.1)
            osc.start(agora)
            osc.stop(agora + 0.1)
        } else if (tipo === 'ponto') {
            osc.type = 'triangle'
            osc.frequency.setValueAtTime(660, agora)
            osc.frequency.setValueAtTime(880, agora + 0.07)
            gain.gain.setValueAtTime(0.18, agora)
            gain.gain.exponentialRampToValueAtTime(0.01, agora + 0.2)
            osc.start(agora)
            osc.stop(agora + 0.2)
        } else if (tipo === 'colisao') {
            osc.type = 'sawtooth'
            osc.frequency.setValueAtTime(180, agora)
            osc.frequency.exponentialRampToValueAtTime(45, agora + 0.3)
            gain.gain.setValueAtTime(0.25, agora)
            gain.gain.exponentialRampToValueAtTime(0.01, agora + 0.3)
            osc.start(agora)
            osc.stop(agora + 0.3)
        }
    }
}

function Barreira(reversa = false) {
    this.elemento = novoElemento('div', 'barreira')
    const borda = novoElemento('div', 'borda')
    const corpo = novoElemento('div', 'corpo')

    this.elemento.appendChild(reversa ? corpo : borda)
    this.elemento.appendChild(reversa ? borda : corpo)

    this.setAltura = altura => corpo.style.height = `${altura}px`
}

function ParDeBarreiras(altura, abertura, x) {
    this.elemento = novoElemento('div', 'par-de-barreiras')
    this.superior = new Barreira(true)
    this.inferior = new Barreira(false)

    this.elemento.appendChild(this.superior.elemento)
    this.elemento.appendChild(this.inferior.elemento)

    this.pontuado = false

    this.sortearAbertura = (novaAbertura = abertura) => {
        const alturaSuperior = Math.random() * (altura - novaAbertura - 100) + 50
        const alturaInferior = altura - novaAbertura - alturaSuperior
        this.superior.setAltura(alturaSuperior)
        this.inferior.setAltura(alturaInferior)
    }

    this.getX = () => parseInt(this.elemento.style.left.split('px')[0])
    this.setX = x => this.elemento.style.left = `${x}px`
    this.getLargura = () => this.elemento.clientWidth

    this.sortearAbertura()
    this.setX(x)
}

function Barreiras(altura, largura, config, notificarPonto) {
    let atual = config

    this.pares = [
        new ParDeBarreiras(altura, atual.abertura, largura),
        new ParDeBarreiras(altura, atual.abertura, largura + atual.espaco),
        new ParDeBarreiras(altura, atual.abertura, largura + atual.espaco * 2),
        new ParDeBarreiras(altura, atual.abertura, largura + atual.espaco * 3)
    ]

    this.setConfig = novaConfig => {
        atual = novaConfig
    }

    this.animar = () => {
        this.pares.forEach(par => {
            par.setX(par.getX() - atual.deslocamento)

            if (par.getX() < -par.getLargura()) {
                par.setX(par.getX() + atual.espaco * this.pares.length)
                par.sortearAbertura(atual.abertura)
                par.pontuado = false
            }

            const meio = largura / 2
            if (!par.pontuado && par.getX() + par.getLargura() < meio) {
                par.pontuado = true
                notificarPonto()
            }
        })
    }

    this.resetar = () => {
        this.pares.forEach((par, i) => {
            par.setX(largura + atual.espaco * i)
            par.sortearAbertura(atual.abertura)
            par.pontuado = false
        })
    }
}

function Passaro(alturaJogo, configInicial) {
    this.elemento = novoElemento('img', 'passaro')
    this.elemento.src = 'imgs/passaro.png'

    let config = configInicial
    let velocidade = 0

    this.setConfig = novaConfig => {
        config = novaConfig
    }

    this.getY = () => parseFloat(this.elemento.style.bottom) || 0
    this.setY = y => this.elemento.style.bottom = `${y}px`
    this.setRotacao = graus => this.elemento.style.transform = `rotate(${graus}deg)`

    this.pular = () => {
        velocidade = config.forcaPulo * config.velocidadePassaro
        Som.tocar('pulo')
    }

    this.resetar = () => {
        velocidade = 0
        this.setY(alturaJogo / 2)
        this.setRotacao(0)
    }

    this.animar = () => {
        velocidade -= config.gravidade * config.velocidadePassaro
        const novoY = this.getY() + (velocidade * config.velocidadePassaro)
        const alturaMaxima = alturaJogo - this.elemento.clientHeight

        if (novoY <= 0) {
            this.setY(0)
            return 'chao'
        } else if (novoY >= alturaMaxima) {
            this.setY(alturaMaxima)
            velocidade = 0
        } else {
            this.setY(novoY)
        }

        const angulo = Math.max(-25, Math.min(70, -velocidade * 6))
        this.setRotacao(angulo)
        return 'ok'
    }

    this.cairDerrota = () => {
        velocidade -= config.gravidade * 1.4
        const novoY = Math.max(0, this.getY() + velocidade)
        this.setY(novoY)
        this.setRotacao(90)
        return novoY <= 0
    }

    this.resetar()
}

function Progresso() {
    this.elemento = novoElemento('span', 'progresso')
    this.atualizarPontos = pontos => {
        this.elemento.innerHTML = pontos
    }
    this.atualizarPontos(0)
}

function estaoSobrepostos(elementoA, elementoB, margem = 5) {
    const a = elementoA.getBoundingClientRect()
    const b = elementoB.getBoundingClientRect()

    const horizontal = a.left + a.width - margem >= b.left && b.left + b.width - margem >= a.left
    const vertical = a.top + a.height - margem >= b.top && b.top + b.height - margem >= a.top
    return horizontal && vertical
}

function colidiu(passaro, barreiras, margem) {
    let colidiu = false
    barreiras.pares.forEach(par => {
        if (!colidiu) {
            const superior = par.superior.elemento
            const inferior = par.inferior.elemento
            colidiu = estaoSobrepostos(passaro.elemento, superior, margem)
                || estaoSobrepostos(passaro.elemento, inferior, margem)
        }
    })
    return colidiu
}

function obterMedalha(pontos) {
    if (pontos >= 30) return '🥇 Medalha de Ouro'
    if (pontos >= 15) return '🥈 Medalha de Prata'
    if (pontos >= 5) return '🥉 Medalha de Bronze'
    return 'Sem medalha — tente novamente!'
}

function FlappyBird() {
    let chaveDificuldade = localStorage.getItem('flappy_dificuldade') || 'facil'
    if (!DIFICULDADES[chaveDificuldade]) chaveDificuldade = 'facil'

    let pontos = 0
    let recorde = parseInt(localStorage.getItem('flappy_recorde')) || 0
    let estado = 'inicio' // 'inicio' | 'jogando' | 'morrendo' | 'gameover'

    const areaDoJogo = document.querySelector('[wm-flappy]')
    const altura = areaDoJogo.clientHeight
    const largura = areaDoJogo.clientWidth    

    const progresso = new Progresso()
    const barreiras = new Barreiras(altura, largura, DIFICULDADES[chaveDificuldade], () => {
        progresso.atualizarPontos(++pontos)
        Som.tocar('ponto')
    })
    const passaro = new Passaro(altura, DIFICULDADES[chaveDificuldade])

    const flash = novoElemento('div', 'flash')

    const telaInicio = novoElemento('div', 'overlay')
    telaInicio.innerHTML = `
        <h2>FLAPPY BIRD</h2>
        <div class="seletor-dificuldade">
            <button type="button" class="btn-dificuldade" data-dif="facil">Fácil</button>
            <button type="button" class="btn-dificuldade" data-dif="medio">Médio</button>
            <button type="button" class="btn-dificuldade" data-dif="dificil">Difícil</button>
        </div>
        <button type="button" class="btn-jogar" id="btn-iniciar">JOGAR</button>
        <p class="instrucao">Pressione ESPAÇO ou CLIQUE para voar</p>
    `

    const telaGameOver = novoElemento('div', 'overlay oculto')
        telaGameOver.innerHTML = `
            <h2>GAME OVER</h2>
            <div class="painel-placar">
                <p>Modo: <span id="modo-final">Fácil</span></p>
                <p>Pontuação: <span id="placar-final">0</span></p>
                <p>Recorde: <span id="placar-recorde">0</span></p>
                <div class="medalha" id="medalha-final"></div>
            </div>
            <div class="acoes-gameover">
                <button type="button" class="btn-jogar" id="btn-reiniciar">TENTAR NOVAMENTE</button>
                <button type="button" class="btn-jogar btn-secundario" id="btn-mudar-dificuldade">MUDAR DIFICULDADE</button>
            </div>
        `
    const voltarParaInicio = () => {
        pontos = 0
        progresso.atualizarPontos(0)
        barreiras.resetar()
        passaro.resetar()
        telaGameOver.classList.add('oculto')
        telaInicio.classList.remove('oculto')
        estado = 'inicio'
    }
    areaDoJogo.appendChild(progresso.elemento)
    areaDoJogo.appendChild(passaro.elemento)
    barreiras.pares.forEach(par => areaDoJogo.appendChild(par.elemento))
    areaDoJogo.appendChild(flash)
    areaDoJogo.appendChild(telaInicio)
    areaDoJogo.appendChild(telaGameOver)

    const botoesDif = telaInicio.querySelectorAll('.btn-dificuldade')

const aplicarDificuldade = novaChave => {
        chaveDificuldade = novaChave
        localStorage.setItem('flappy_dificuldade', chaveDificuldade)
        const cfg = DIFICULDADES[chaveDificuldade]

        areaDoJogo.classList.remove('dif-facil', 'dif-medio', 'dif-dificil')
        areaDoJogo.classList.add(`dif-${chaveDificuldade}`)

        barreiras.setConfig(cfg)
        passaro.setConfig(cfg)
        barreiras.resetar()
        passaro.resetar()

        botoesDif.forEach(btn => {
            btn.classList.toggle('ativo', btn.dataset.dif === chaveDificuldade)
        })
    }

    aplicarDificuldade(chaveDificuldade)

    botoesDif.forEach(btn => {
        btn.addEventListener('mousedown', e => e.stopPropagation())
        btn.addEventListener('click', e => {
            e.stopPropagation()
            aplicarDificuldade(btn.dataset.dif)
        })
    })

    const iniciarJogo = () => {
        pontos = 0
        progresso.atualizarPontos(0)
        barreiras.resetar()
        passaro.resetar()
        telaInicio.classList.add('oculto')
        telaGameOver.classList.add('oculto')
        estado = 'jogando'
        passaro.pular()
    }

    const acionarDerrota = () => {
        estado = 'morrendo'
        Som.tocar('colisao')

        flash.classList.add('ativo')
        setTimeout(() => flash.classList.remove('ativo'), 180)

        if (pontos > recorde) {
            recorde = pontos
            localStorage.setItem('flappy_recorde', recorde)
        }
    }

    const mostrarGameOver = () => {
        estado = 'gameover'
        document.getElementById('modo-final').textContent = DIFICULDADES[chaveDificuldade].nome
        document.getElementById('placar-final').textContent = pontos
        document.getElementById('placar-recorde').textContent = recorde
        document.getElementById('medalha-final').textContent = obterMedalha(pontos)
        telaGameOver.classList.remove('oculto')
    }

    document.getElementById('btn-iniciar').addEventListener('mousedown', e => e.stopPropagation())
    document.getElementById('btn-iniciar').addEventListener('click', e => {
        e.stopPropagation()
        iniciarJogo()
    })

    const btnMudarDificuldade = document.getElementById('btn-mudar-dificuldade')
    btnMudarDificuldade.addEventListener('mousedown', e => e.stopPropagation())
    btnMudarDificuldade.addEventListener('click', e => {
        e.stopPropagation()
        voltarParaInicio()
    })

    document.getElementById('btn-reiniciar').addEventListener('mousedown', e => e.stopPropagation())
    document.getElementById('btn-reiniciar').addEventListener('click', e => {
        e.stopPropagation()
        iniciarJogo()
    })

    const acaoPular = () => {
        if (estado === 'jogando') {
            passaro.pular()
        } else if (estado === 'inicio') {
            iniciarJogo()
        }
    }

    areaDoJogo.addEventListener('mousedown', acaoPular)
    window.addEventListener('keydown', e => {
        if (e.code === 'Space' || e.code === 'ArrowUp') {
            e.preventDefault()
            if (estado === 'gameover') {
                iniciarJogo()
            } else {
                acaoPular()
            }
        }
    })

    const loop = () => {
        if (estado === 'jogando') {
            barreiras.animar()
            const statusPassaro = passaro.animar()

            if (colidiu(passaro, barreiras, DIFICULDADES[chaveDificuldade].margemColisao) || statusPassaro === 'chao') {
                acionarDerrota()
            }
        } else if (estado === 'morrendo') {
            const chegouNoChao = passaro.cairDerrota()
            if (chegouNoChao) {
                mostrarGameOver()
            }
        }

        requestAnimationFrame(loop)
    }

    this.start = () => {
        requestAnimationFrame(loop)
    }
}

new FlappyBird().start()