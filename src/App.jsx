import { useCallback, useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { NICHES } from './data/niches.js';
import { randomIndex } from './logic/random.js';
import { createD20 } from './three/createD20.js';

function App() {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const rollingRef = useRef(false);
  const timelineRef = useRef(null);
  const [isRolling, setIsRolling] = useState(false);
  const [result, setResult] = useState(null);
  const [rollCount, setRollCount] = useState(0);

  useEffect(() => {
    if (!mountRef.current) return undefined;
    const scene = createD20(mountRef.current);
    sceneRef.current = scene;

    return () => {
      timelineRef.current?.kill();
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  const finishRoll = useCallback((index) => {
    const scene = sceneRef.current;
    if (!scene) return;

    // Reaplica o quaternion calculado para evitar qualquer resíduo numérico.
    scene.dieGroup.quaternion.copy(scene.getTargetQuaternion(index));
    scene.dieGroup.position.y = -0.08;
    scene.dieGroup.scale.set(1, 1, 1);
    scene.setWinner(index);
    scene.setRolling(false);
    rollingRef.current = false;
    setResult({ index, name: NICHES[index] });
    setRollCount((count) => count + 1);
    setIsRolling(false);
  }, []);

  const launch = useCallback(() => {
    const scene = sceneRef.current;
    if (!scene || rollingRef.current) return;

    // O resultado verdadeiro é escolhido antes de qualquer animação começar.
    const winnerIndex = randomIndex(NICHES.length);
    let targetQuaternion = scene.getTargetQuaternion(winnerIndex);
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    rollingRef.current = true;
    setIsRolling(true);
    scene.setRolling(true);

    if (reducedMotion) {
      const startQuaternion = scene.dieGroup.quaternion.clone();
      const progress = { value: 0 };
      timelineRef.current = gsap.to(progress, {
        value: 1,
        duration: 0.65,
        ease: 'power2.out',
        onUpdate: () => scene.dieGroup.quaternion.slerpQuaternions(startQuaternion, targetQuaternion, progress.value),
        onComplete: () => finishRoll(winnerIndex),
      });
      return;
    }

    const currentRotation = scene.dieGroup.rotation.clone();
    const randomTurns = (minimum, maximum) => minimum + Math.floor(Math.random() * (maximum - minimum + 1));
    const targetRotation = {
      x: currentRotation.x + randomTurns(3, 5) * Math.PI * 2 + (Math.random() - 0.5) * 1.7,
      y: currentRotation.y + randomTurns(3, 6) * Math.PI * 2 + (Math.random() - 0.5) * 2.1,
      z: currentRotation.z + randomTurns(2, 4) * Math.PI * 2 + (Math.random() - 0.5) * 1.5,
    };

    scene.dieGroup.position.y = -0.08;
    const settle = { value: 0 };
    let impactTriggered = false;
    let startQuaternion = null;

    const timeline = gsap.timeline({
      onComplete: () => finishRoll(winnerIndex),
    });

    // Elevação curta, queda acelerada e rotação em eixos diferentes.
    timeline
      .to(scene.dieGroup.position, { y: 0.82, duration: 0.55, ease: 'power1.out' }, 0)
      .to(scene.dieGroup.position, { y: -0.08, duration: 1.05, ease: 'power2.in' }, 0.55)
      .to(scene.dieGroup.rotation, { ...targetRotation, duration: 4.65, ease: 'power2.inOut' }, 0.08)
      // Impacto e quique curto na superfície.
      .to(scene.dieGroup.position, { y: 0.15, duration: 0.22, ease: 'power2.out' }, 1.42)
      .to(scene.dieGroup.position, { y: -0.08, duration: 0.55, ease: 'bounce.out' }, 1.64)
      .to(scene.dieGroup.scale, { x: 1.045, y: 0.955, z: 1.045, duration: 0.14, ease: 'power2.in' }, 1.42)
      .to(scene.dieGroup.scale, { x: 1, y: 1, z: 1, duration: 0.42, ease: 'elastic.out(1, 0.58)' }, 1.64)
      .call(() => {
        if (impactTriggered) return;
        impactTriggered = true;
        const { ring, material } = scene.pulseImpact();
        gsap.to(ring.scale, { x: 1.85, y: 1.85, z: 1.85, duration: 0.46, ease: 'power2.out' });
        gsap.to(material, {
          opacity: 0,
          duration: 0.46,
          ease: 'power2.out',
          onComplete: () => { ring.visible = false; },
        });
      }, null, 1.45)
      // A rotação aleatória termina; agora o quaternion converge para a face sorteada.
      .call(() => {
        // Recalcula após qualquer redimensionamento ocorrido durante o lançamento.
        targetQuaternion = scene.getTargetQuaternion(winnerIndex);
        startQuaternion = scene.dieGroup.quaternion.clone();
      }, null, 4.95)
      .to(settle, {
        value: 1,
        duration: 1.55,
        ease: 'power3.out',
        onUpdate: () => {
          if (startQuaternion) {
            scene.dieGroup.quaternion.slerpQuaternions(startQuaternion, targetQuaternion, settle.value);
          }
        },
      }, 4.95);

    timelineRef.current = timeline;
  }, [finishRoll]);

  return (
    <div className="app-shell">
      <div className="ambient ambient-one" aria-hidden="true" />
      <div className="ambient ambient-two" aria-hidden="true" />
      <div className="grid-overlay" aria-hidden="true" />

      <header className="topbar">
        <a className="brand" href="#inicio" aria-label="D20, início">
          <span className="brand-mark">D<span>20</span></span>
          <span className="brand-copy">
            <strong>NICHO<span>LAB</span></strong>
            <small>FERRAMENTA DE DESCOBERTA</small>
          </span>
        </a>
        <div className="topbar-meta">
          <span className="live-dot" />
          <span>SORTEIO LOCAL</span>
          <span className="meta-divider" />
          <span>20 POSSIBILIDADES</span>
        </div>
      </header>

      <main id="inicio">
        <section className="intro" aria-labelledby="page-title">
          <div className="eyebrow"><span /> UMA IDEIA PODE COMEÇAR AQUI</div>
          <h1 id="page-title">QUAL SERÁ O PRÓXIMO <span>PROJETO?</span></h1>
          <p>20 nichos. Um lançamento. Um novo projeto.</p>
        </section>

        <section className="workspace" aria-label="Sorteador 3D de nichos">
          <div className="scene-panel">
            <div className="panel-topline">
              <span className="panel-kicker">OBJETO 3D / D20</span>
              <span className="drag-tag"><span className="drag-icon">↔</span> ARRASTE PARA OBSERVAR</span>
            </div>
            <div className="scene-stage" ref={mountRef}>
              <div className="scene-vignette" aria-hidden="true" />
              <div className="scene-coordinate coordinate-top" aria-hidden="true">20 FACES <i>·</i> 1 RESULTADO</div>
              <div className="scene-coordinate coordinate-bottom" aria-hidden="true">MODELO GEOMÉTRICO EM TEMPO REAL</div>
              {isRolling && <div className="rolling-indicator"><span className="spinner" /> DADO EM MOVIMENTO</div>}
            </div>
            <div className="scene-footer">
              <div className="legend-item"><span className="legend-metal" /> ICOSAEDRO REGULAR</div>
              <div className="legend-item"><span className="legend-gold" /> FACE VENCEDORA</div>
              <span className="scene-footer-right">THREE.JS <b>●</b> WEBGL</span>
            </div>
          </div>

          <aside className="result-panel" aria-label="Resultado do sorteio">
            <div className="result-panel-head">
              <span className="result-overline">SEU PRÓXIMO PASSO</span>
              <span className={`status-chip ${isRolling ? 'status-rolling' : result ? 'status-done' : ''}`}>
                <i /> {isRolling ? 'SORTEANDO' : result ? 'CONCLUÍDO' : 'AGUARDANDO'}
              </span>
            </div>

            <div className="result-content" aria-live="polite" aria-atomic="true">
              <span className="result-label">NICHO SORTEADO</span>
              {result ? (
                <>
                  <div className="result-number">FACE {String(result.index + 1).padStart(2, '0')} <span>/ 20</span></div>
                  <h2 className="result-name">{result.name}</h2>
                  <p className="result-description">Este é o nicho selecionado para o seu próximo projeto de site.</p>
                </>
              ) : (
                <>
                  <div className="result-placeholder-mark">?</div>
                  <h2 className="result-name result-empty">O acaso escolhe.<br />Você constrói.</h2>
                  <p className="result-description">Lance o dado para descobrir qual mercado vai receber seu próximo projeto.</p>
                </>
              )}
            </div>

            <div className="result-action">
              <button className="launch-button" type="button" onClick={launch} disabled={isRolling}>
                <span className="button-icon">{isRolling ? '◌' : '↗'}</span>
                <span>{isRolling ? 'LANÇANDO...' : result ? 'LANÇAR NOVAMENTE' : 'LANÇAR DADO'}</span>
                <span className="button-arrow">{isRolling ? '' : '→'}</span>
              </button>
              <span className="button-caption">{isRolling ? 'O resultado já foi definido.' : 'UM NOVO SORTEIO, UMA NOVA POSSIBILIDADE.'}</span>
            </div>

            <div className="result-stats">
              <div><strong>20</strong><span>NICHOS</span></div>
              <div className="stats-separator" />
              <div><strong>{String(rollCount).padStart(2, '0')}</strong><span>LANÇAMENTOS</span></div>
              <div className="stats-separator" />
              <div><strong>1/20</strong><span>CHANCE CADA</span></div>
            </div>
          </aside>
        </section>

        <section className="bottom-note" aria-label="Informações do sorteador">
          <div className="note-left"><span className="note-symbol">✳</span><span>Todos os nichos têm a mesma probabilidade de aparecer.</span></div>
          <div className="note-right"><span>20 FACETAS ÚNICAS</span><i /> <span>100% NO NAVEGADOR</span></div>
        </section>
      </main>

      <footer className="footer">
        <span>NICHO<span className="footer-gold">LAB</span> <b>© 2026</b></span>
        <span>FEITO PARA TRANSFORMAR SORTE EM PROJETO.</span>
      </footer>
    </div>
  );
}

export default App;
