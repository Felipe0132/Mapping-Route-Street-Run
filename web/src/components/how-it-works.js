export function renderHowItWorks() {
  return `
    <details class="how-it-works">
      <summary>Como funciona</summary>
      <div class="how-it-works-body">
        <p>
          O <strong>pace base</strong> é a sua referência em terreno plano. A partir da rota em GPX, o modelo divide o percurso por relevo e ajusta o ritmo de cada trecho pelo custo energético de <strong>Minetti et al. (2002)</strong> — a mesma lógica do <strong>GAP</strong> (<em>Grade Adjusted Pace</em>), aplicada no sentido inverso para planejar a prova.
        </p>
        <ul>
          <li><strong>Subidas e descidas:</strong> inclinações recebem ajuste proporcional ao custo metabólico (descidas limitadas a −2% equivalentes por segurança biomecânica).</li>
          <li><strong>Aquecimento:</strong> o primeiro trecho plano recebe +5% no ritmo para controlar a largada.</li>
          <li><strong>Progressão e final:</strong> trechos planos longos progridem gradualmente até −5%, e o último trecho plano recebe um estímulo final mais forte.</li>
        </ul>
      </div>
    </details>
  `;
}
