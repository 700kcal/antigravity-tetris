import { TetrisGame } from './game.js';

const scoreDisplay = document.getElementById('score');
const finalScoreDisplay = document.getElementById('final-score');
const gameOverOverlay = document.getElementById('game-over-overlay');
const startScreenOverlay = document.getElementById('start-screen-overlay');
const restartBtn = document.getElementById('restart-btn');
const startBtn = document.getElementById('start-btn');

let game;

// Debug logging
console.log('Main.js loaded');

function initGame() {
    console.log('Starting game...');
    try {
        if (game) {
            game.cleanup();
        }

        scoreDisplay.innerText = '0';
        gameOverOverlay.classList.add('hidden');
        startScreenOverlay.classList.add('hidden');

        // Cleanup previous if exists? (Simple reload usually easier, but let's re-instantiate)
        game = new TetrisGame(
            'tetris-grid',
            (score) => {
                scoreDisplay.innerText = score;
            },
            (finalScore) => {
                finalScoreDisplay.innerText = finalScore;
                gameOverOverlay.classList.remove('hidden');
            }
        );

        game.start();
        console.log('Game started');
    } catch (e) {
        console.error('Failed to start game:', e);
        alert('エラーが発生しました: ' + e.message);
    }
}

restartBtn.addEventListener('click', () => {
    console.log('Restart clicked');
    initGame();
});

if (startBtn) {
    startBtn.addEventListener('click', () => {
        console.log('Start clicked');
        initGame();
    });
} else {
    console.error('Start button not found');
}
