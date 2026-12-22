import { useEffect, useRef } from 'react';

export default function GameCanvas() {
    const canvasRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');

        // Stage 1 placeholder render
        ctx.fillStyle = '#1b2029';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 24px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('DADAR PLATFORM 1 — CANVAS READY', canvas.width / 2, canvas.height / 2 - 10);

        ctx.fillStyle = '#9ca3af';
        ctx.font = '15px sans-serif';
        ctx.fillText('Stage 2 will load train physics, doors & front-pack hitbox', canvas.width / 2, canvas.height / 2 + 22);
    }, []);

    return (
        <canvas
            ref={canvasRef}
            width={960}
            height={540}
            className="game-canvas"
        />
    );
}