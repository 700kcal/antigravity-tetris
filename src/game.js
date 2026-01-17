import { SHAPES, COLORS } from './tetrominoes.js';

export class TetrisGame {
    constructor(canvasId, updateScoreCallback, onGameOverCallback) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.updateScoreCallback = updateScoreCallback;
        this.onGameOverCallback = onGameOverCallback;

        this.cols = 10;
        this.rows = 20;
        this.blockSize = 30;

        // Initialize grid (0 = empty, string = color)
        this.grid = Array(this.rows).fill().map(() => Array(this.cols).fill(0));

        this.score = 0;
        this.gameOver = false;
        this.dropInterval = 1000;
        this.lastTime = 0;
        this.dropCounter = 0;

        this.piece = null;

        this.bindInput();
        this.spawnPiece();
    }

    start() {
        this.lastTime = performance.now();
        this.animate();
    }

    spawnPiece() {
        const type = this.randomType();
        const shape = SHAPES[type];

        this.piece = {
            matrix: shape,
            type: type,
            // Spawn at the BOTTOM centered
            // Start y at rows - shape height (or slightly lower to look like it's entering)
            // For simplicity, let's spawn it fully inside at the bottom
            x: Math.floor((this.cols - shape[0].length) / 2),
            y: this.rows - shape.length
        };

        // Immediate collision check on spawn = Game Over
        if (this.collide(this.piece.x, this.piece.y, this.piece.matrix)) {
            this.gameOver = true;
            this.onGameOverCallback(this.score);
        }
    }

    randomType() {
        const types = 'IJLOSTZ';
        return types[Math.floor(Math.random() * types.length)];
    }

    // Rotates matrix 90 degrees clockwise
    rotate(matrix) {
        const N = matrix.length;
        const result = matrix.map((row, i) =>
            row.map((val, j) => matrix[N - 1 - j][i])
        );
        return result;
    }

    rotatePiece() {
        if (this.gameOver) return;

        const rotated = this.rotate(this.piece.matrix);
        // Wall kick / collision check
        let offset = 1;
        const pos = this.piece.x;

        // Simple wall kick attempt
        if (!this.collide(this.piece.x, this.piece.y, rotated)) {
            this.piece.matrix = rotated;
            return;
        }

        // Try shifting left/right if stuck
        if (!this.collide(pos + offset, this.piece.y, rotated)) {
            this.piece.x += offset;
            this.piece.matrix = rotated;
            return;
        }
        if (!this.collide(pos - offset, this.piece.y, rotated)) {
            this.piece.x -= offset;
            this.piece.matrix = rotated;
            return;
        }
    }

    move(dir) {
        if (this.gameOver) return;
        if (!this.collide(this.piece.x + dir, this.piece.y, this.piece.matrix)) {
            this.piece.x += dir;
        }
    }

    // ANTI-GRAVITY: Move UP
    drop() {
        if (this.gameOver) return;

        // Try moving UP (y - 1)
        if (!this.collide(this.piece.x, this.piece.y - 1, this.piece.matrix)) {
            this.piece.y--;
            this.dropCounter = 0; // Reset auto-drop counter on manual drop
        } else {
            // Hit something above or the ceiling
            this.lock();
        }
    }

    // Hard Drop: Move UP until collision
    hardDrop() {
        if (this.gameOver) return;
        while (!this.collide(this.piece.x, this.piece.y - 1, this.piece.matrix)) {
            this.piece.y--;
        }
        this.lock();
    }

    collide(x, y, matrix) {
        for (let r = 0; r < matrix.length; r++) {
            for (let c = 0; c < matrix[r].length; c++) {
                if (matrix[r][c] !== 0) {
                    let newX = x + c;
                    let newY = y + r;

                    // Bounds check
                    // Check if outside horizontal bounds
                    if (newX < 0 || newX >= this.cols) return true;

                    // ANTI-GRAVITY Bound Check:
                    // If newY < 0, it means we hit the CEILING (which is the "floor" in this mode)
                    if (newY < 0) return true;

                    // If newY >= rows, it's technically below the screen (start area), usually safe unless existing blocks
                    if (newY >= this.rows) {
                        // This might happen on spawn if we spawn partially off-screen
                        // For now we assume solid walls, so verify if valid grid access
                        if (newY >= this.rows) return false; // Allowed to exist "below" start line? 
                        // Actually, let's treat >= rows as out of bounds, preventing movement down out of board
                        // But we spawn at bottom, so movement DOWN is actually away from stack
                        // We only care about hitting "set" blocks
                    }

                    // Grid check (if within bounds)
                    if (newY >= 0 && newY < this.rows && this.grid[newY][newX] !== 0) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    lock() {
        // Add piece to grid
        this.piece.matrix.forEach((row, r) => {
            row.forEach((val, c) => {
                if (val !== 0) {
                    const py = this.piece.y + r;
                    const px = this.piece.x + c;
                    if (py >= 0 && py < this.rows) {
                        this.grid[py][px] = this.piece.type;
                    }
                }
            });
        });

        this.checkLines();
        this.spawnPiece();
        this.dropCounter = 0;
    }

    // Check for full lines
    // ANTI-GRAVITY: Lines accumulate at y=0 (Top)
    // If we clear a line at index `r`, we need to move everything from `r + 1` down to `rows - 1` UPwards.
    checkLines() {
        let linesCleared = 0;

        // Iterate from Top (0) to Bottom (rows)
        for (let r = 0; r < this.rows; r++) {
            if (this.grid[r].every(val => val !== 0)) {
                linesCleared++;
                // Remove this row
                const row = this.grid.splice(r, 1)[0];
                // Add new empty row at the BOTTOM to fill gap
                // Because gravity is UP, "falling" means moving towards index 0.
                // If we remove index 5, index 6 becomes 5.
                // So actually, standard array splice works perfectly for "falling up"!
                // Wait...
                // Standard Tetris (Gravity Down): Remove row 19. Row 18 moves to 19. Unshift new row at 0.
                // Anti-Gravity (Gravity Up): Remove row 0. Row 1 moves to 0. Push new row at 19.
                // So yes, splice(r, 1) removes it, everything below shifts up (lower index).
                // Then we push a new empty row at the end.
                this.grid.push(Array(this.cols).fill(0));

                // Since we removed row `r`, the next row shifted into `r`. 
                // We need to decrement `r` to check this new row position again.
                r--;
            }
        }

        if (linesCleared > 0) {
            // Scoring (Classic Nintendo based)
            const points = [0, 40, 100, 300, 1200];
            this.score += points[linesCleared];
            this.updateScoreCallback(this.score);
        }
    }

    update(deltaTime) {
        if (this.gameOver) return;

        this.dropCounter += deltaTime;
        if (this.dropCounter > this.dropInterval) {
            this.drop(); // Moves UP
        }
    }

    draw() {
        // Clear canvas
        this.ctx.fillStyle = '#0a0a1a';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw Grid Blocks
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                if (this.grid[r][c] !== 0) {
                    this.drawBlock(c, r, this.grid[r][c]);
                }
            }
        }

        // Draw Active Piece
        if (this.piece) {
            this.piece.matrix.forEach((row, r) => {
                row.forEach((val, c) => {
                    if (val !== 0) {
                        this.drawBlock(this.piece.x + c, this.piece.y + r, this.piece.type);
                    }
                });
            });
        }
    }

    drawBlock(x, y, type) {
        const color = COLORS[type];
        this.ctx.fillStyle = color;
        this.ctx.shadowBlur = 10;
        this.ctx.shadowColor = color;

        // Inset slightly for grid effect
        this.ctx.fillRect(
            x * this.blockSize + 1,
            y * this.blockSize + 1,
            this.blockSize - 2,
            this.blockSize - 2
        );

        this.ctx.shadowBlur = 0; // Reset

        // Light inner highlight
        this.ctx.fillStyle = 'rgba(255,255,255,0.3)';
        this.ctx.fillRect(
            x * this.blockSize + 1,
            y * this.blockSize + 1,
            this.blockSize - 2,
            4 // Top highlight
        );
    }

    bindInput() {
        this.keyDownHandler = (e) => {
            if (this.gameOver) return;

            switch (e.key) {
                case 'ArrowLeft':
                    this.move(-1);
                    break;
                case 'ArrowRight':
                    this.move(1);
                    break;
                case 'ArrowUp':
                    // Arrow Up -> Hard Drop (Upwards)
                    this.hardDrop();
                    break;
                case 'ArrowDown':
                    // Arrow Down -> Soft Drop (Upwards)
                    this.drop();
                    break;
                case 'z':
                case 'Z':
                case ' ': // Space bar
                    this.rotatePiece();
                    break;
                case 'x':
                case 'X':
                    this.rotatePiece();
                    break;
            }
        };
        document.addEventListener('keydown', this.keyDownHandler);
    }

    cleanup() {
        this.gameOver = true;
        if (this.keyDownHandler) {
            document.removeEventListener('keydown', this.keyDownHandler);
        }
    }

    animate(time = 0) {
        const deltaTime = time - this.lastTime;
        this.lastTime = time;

        this.update(deltaTime);
        this.draw();

        if (!this.gameOver) {
            requestAnimationFrame(this.animate.bind(this));
        }
    }
}
