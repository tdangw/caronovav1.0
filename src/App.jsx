import React, { useState, useEffect, useCallback, useRef } from 'react';
import './App.css'; // Import file CSS

const BOARD_SIZE = 15;
const WIN_CONDITION = 5;
const TURN_TIME = 15; // seconds

const initialSkins = [
    { id: 1, name: 'Cổ điển', icon: '❌', theme: 'Cổ điển', price: 0 }, { id: 2, name: 'Cổ điển', icon: '⭕', theme: 'Cổ điển', price: 0 },
    { id: 3, name: 'Cười', icon: '😂', theme: 'Emoji', price: 100 }, { id: 4, name: 'Tim', icon: '❤️', theme: 'Emoji', price: 100 },
    { id: 5, name: 'Cây', icon: '🌳', theme: 'Thiên nhiên', price: 150 }, { id: 6, name: 'Hoa', icon: '🌸', theme: 'Thiên nhiên', price: 150 },
    { id: 7, name: 'Tên lửa', icon: '🚀', theme: 'Vũ trụ', price: 200 }, { id: 8, name: 'Hành tinh', icon: '🪐', theme: 'Vũ trụ', price: 200 },
    { id: 9, name: 'Mèo', icon: '🐱', theme: 'Động vật', price: 250 }, { id: 10, name: 'Chó', icon: '🐶', theme: 'Động vật', price: 250 },
    { id: 11, name: 'Táo', icon: '🍎', theme: 'Trái cây', price: 120 }, { id: 12, name: 'Dưa hấu', icon: '🍉', theme: 'Trái cây', price: 120 },
    { id: 13, name: 'Bóng đá', icon: '⚽', theme: 'Thể thao', price: 180 }, { id: 14, name: 'Bóng rổ', icon: '🏀', theme: 'Thể thao', price: 180 },
    { id: 15, name: 'Đũa phép', icon: '🪄', theme: 'Phép thuật', price: 300 }, { id: 16, name: 'Pha lê', icon: '🔮', theme: 'Phép thuật', price: 300 },
];

let geminiApiKey;

const callGeminiAPI = async (prompt) => {
    if (geminiApiKey === undefined) {
        geminiApiKey = window.prompt("Nhập Gemini API key của bạn cho tab này:")?.trim() || "";
    }

    if (!geminiApiKey) {
        if (prompt.includes("bình luận")) return "Nước đi hay đó!";
        if (prompt.includes("phân tích")) return "Đây là một ván cờ kịch tính. Người thắng đã tận dụng tốt sai lầm của đối phương ở nước thứ 10.";
        return "AI đang suy nghĩ...";
    }

    const apiUrl = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent";
    const payload = { contents: [{ role: "user", parts: [{ text: prompt }] }] };
    try {
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiApiKey },
            body: JSON.stringify(payload)
        });
        if (!response.ok) throw new Error("API call failed with status: " + response.status);
        const result = await response.json();
        if (result.candidates && result.candidates[0]?.content?.parts[0]) return result.candidates[0].content.parts[0].text;
        console.error("Unexpected API response structure:", result);
        return "Không thể nhận phản hồi từ AI.";
    } catch (error) {
        console.error("Error calling Gemini API:", error);
        return "Lỗi kết nối với AI.";
    }
};

const Modal = ({ isOpen, onClose, children }) => {
    if (!isOpen) return null;
    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-container" onClick={e => e.stopPropagation()}>
                <button className="close-button" onClick={onClose}>&times;</button>
                {children}
            </div>
        </div>
    );
};

function App() {
    const [board, setBoard] = useState(() => Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(null)));
    const [currentPlayer, setCurrentPlayer] = useState('X');
    const [gameOver, setGameOver] = useState({ isOver: false, winner: null, line: [] });
    const [statusMessage, setStatusMessage] = useState('Bắt đầu nào! Lượt của bạn.');
    const [lastMove, setLastMove] = useState(null);
    const [coins, setCoins] = useState(1000);
    const [stats, setStats] = useState({ wins: 0, draws: 0, losses: 0 });
    const [ownedSkins, setOwnedSkins] = useState([1, 2]);
    const [playerSkin, setPlayerSkin] = useState(initialSkins[0].icon);
    const [aiSkin, setAiSkin] = useState(initialSkins[1].icon);
    const [showShop, setShowShop] = useState(false);
    const [selectedSkin, setSelectedSkin] = useState(initialSkins[0]);
    const [timer, setTimer] = useState(TURN_TIME);
    const intervalId = useRef(null);
    const [aiBanter, setAiBanter] = useState("");
    const [showAnalysis, setShowAnalysis] = useState(false);
    const [gameAnalysis, setGameAnalysis] = useState("");
    const [isAnalysisLoading, setIsAnalysisLoading] = useState(false);
    const [showSkinInUseAlert, setShowSkinInUseAlert] = useState(false); // <-- Dòng mới

    const stopTimer = useCallback(() => { if (intervalId.current) clearInterval(intervalId.current); }, []);
    const startTimer = useCallback(() => { stopTimer(); intervalId.current = setInterval(() => setTimer(prev => prev - 1), 1000); }, [stopTimer]);
    const switchTurn = useCallback(() => { setCurrentPlayer(prev => prev === 'X' ? 'O' : 'X'); setTimer(TURN_TIME); if (!gameOver.isOver) startTimer(); }, [gameOver.isOver, startTimer]);
    
    useEffect(() => { setStatusMessage(currentPlayer === 'X' ? 'Lượt của bạn.' : 'AI đang suy nghĩ...'); }, [currentPlayer]);

    const resetGame = useCallback(() => {
        setBoard(Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(null)));
        setCurrentPlayer('X');
        setGameOver({ isOver: false, winner: null, line: [] });
        setLastMove(null);
        setAiBanter("");
        setGameAnalysis("");
        setShowAnalysis(false);
        const availableAiSkins = initialSkins.filter(s => s.icon !== playerSkin);
        const randomAiSkin = availableAiSkins[Math.floor(Math.random() * availableAiSkins.length)];
        setAiSkin(randomAiSkin.icon);
        setTimer(TURN_TIME);
        startTimer();
    }, [playerSkin, startTimer]);
    
    const handleEndGame = useCallback((winner, line = []) => {
        stopTimer();
        setGameOver({ isOver: true, winner, line });
        if (winner === 'X') {
            setStatusMessage('🎉 Bạn đã thắng! (+50 xu)');
            setCoins(c => c + 50);
            setStats(s => ({ ...s, wins: s.wins + 1 }));
        } else if (winner === 'O') {
            setStatusMessage('🤖 AI đã thắng! (+10 xu)');
            setCoins(c => c + 10);
            setStats(s => ({ ...s, losses: s.losses + 1 }));
        } else {
            setStatusMessage('🤝 Hòa! (+20 xu)');
            setCoins(c => c + 20);
            setStats(s => ({ ...s, draws: s.draws + 1 }));
        }
    }, [stopTimer]);

    useEffect(() => {
        if (gameOver.isOver) return;
        if (timer <= 0) {
            const winner = currentPlayer === 'X' ? 'O' : 'X';
            const loserName = currentPlayer === 'X' ? 'Bạn' : 'AI';
            setStatusMessage(`${loserName} đã hết giờ! ${winner === 'X' ? 'Bạn' : 'AI'} thắng!`);
            handleEndGame(winner);
        }
    }, [timer, gameOver.isOver, currentPlayer, handleEndGame]);
    
    useEffect(() => {
        if (showShop || showAnalysis) document.body.classList.add('modal-open');
        else document.body.classList.remove('modal-open');
        return () => document.body.classList.remove('modal-open');
    }, [showShop, showAnalysis]);

    const checkWinPure = useCallback((r, c, player, currentBoard) => {
        const directions = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 1, y: -1 }];
        for (const dir of directions) {
            let count = 1, line = [{ r, c }];
            for (let i = 1; i < WIN_CONDITION; i++) {
                const newR = r + dir.y * i, newC = c + dir.x * i;
                if (newR >= 0 && newR < BOARD_SIZE && newC >= 0 && newC < BOARD_SIZE && currentBoard[newR][newC] === player) { count++; line.push({ r: newR, c: newC }); } else break;
            }
            for (let i = 1; i < WIN_CONDITION; i++) {
                const newR = r - dir.y * i, newC = c - dir.x * i;
                if (newR >= 0 && newR < BOARD_SIZE && newC >= 0 && newC < BOARD_SIZE && currentBoard[newR][newC] === player) { count++; line.push({ r: newR, c: newC }); } else break;
            }
            if (count >= WIN_CONDITION) return line;
        }
        return null;
    }, []);
    
    const checkDraw = (currentBoard) => currentBoard.every(row => row.every(cell => cell !== null));
    
    const fetchAiBanter = async (currentBoard) => {
        setAiBanter("...");
        const boardString = currentBoard.map(row => row.map(cell => cell || '-').join(' ')).join('\n');
        const prompt = `Bạn là một AI thông minh và hóm hỉnh đang chơi cờ Caro (Gomoku). Người chơi (dùng 'X') vừa đi một nước. Đây là bàn cờ:\n${boardString}\nHãy đưa ra một lời bình luận, nhận xét hoặc chế nhạo ngắn gọn (dưới 10 từ) bằng tiếng Việt.`;
        const banter = await callGeminiAPI(prompt);
        setAiBanter(banter);
    };
    
    const handleAnalysisClick = async () => {
        setShowAnalysis(true);
        setIsAnalysisLoading(true);
        const boardString = board.map(row => row.map(cell => cell || '-').join(' ')).join('\n');
        const winnerText = gameOver.winner === 'X' ? "Người chơi (X) đã thắng" : gameOver.winner === 'O' ? "AI (O) đã thắng" : "Ván cờ hòa";
        const prompt = `Bạn là một bình luận viên cờ Caro hài hước và có chút cà khịa. Hãy phân tích ván cờ vừa kết thúc một cách vui vẻ, không cần quá chuyên môn. ${winnerText}. Đây là bàn cờ cuối cùng:\n${boardString}\nHãy chỉ ra "nước đi thần sầu" của người thắng và "khoảnh khắc ngơ ngác" của người thua. Dùng giọng văn dí dỏm, dễ hiểu, như đang bình luận trực tiếp cho khán giả không chuyên. Đừng dùng từ ngữ học thuật! Tối đa là 120 chữ.`;
        const analysis = await callGeminiAPI(prompt);
        setGameAnalysis(analysis);
        setIsAnalysisLoading(false);
    };

    const handleCellClick = (r, c) => {
        if (board[r][c] || gameOver.isOver || currentPlayer !== 'X') return;
        const newBoard = board.map(row => [...row]);
        newBoard[r][c] = 'X';
        setBoard(newBoard);
        setLastMove({r, c});
        fetchAiBanter(newBoard);
        const winningLine = checkWinPure(r, c, 'X', newBoard);
        if (winningLine) {
            handleEndGame('X', winningLine); return;
        }
        if (checkDraw(newBoard)) {
            handleEndGame('draw'); return;
        }
        switchTurn();
        setTimeout(() => aiMove(newBoard), 700);
    };
    
    const evaluateMove = useCallback((r, c, player, board, scores) => {
        let score = 0;
        const directions = [[0, 1], [1, 0], [1, 1], [1, -1]];

        for (const [dr, dc] of directions) {
            let count = 1;
            let openEnds = 0;
            
            for (let i = 1; i < 5; i++) {
                const nr = r + i * dr, nc = c + i * dc;
                if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE || board[nr][nc] !== player) {
                    if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && !board[nr][nc]) openEnds++;
                    break;
                }
                count++;
            }
            
            for (let i = 1; i < 5; i++) {
                const nr = r - i * dr, nc = c - i * dc;
                if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE || board[nr][nc] !== player) {
                    if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && !board[nr][nc]) openEnds++;
                    break;
                }
                count++;
            }

            if (count >= 5) score += scores.WIN;
            else if (count === 4) {
                if (openEnds === 2) score += scores.OPEN_FOUR;
                else if (openEnds === 1) score += scores.CLOSED_FOUR;
            } else if (count === 3) {
                if (openEnds === 2) score += scores.OPEN_THREE;
            }
        }
        return score;
    }, []);

    const findBestMove = useCallback((currentBoard) => {
        const scores = {
            WIN: 100000,
            BLOCK_WIN: 50000,
            OPEN_FOUR: 10000,
            BLOCK_OPEN_FOUR: 8000,
            OPEN_THREE: 5000,
            BLOCK_OPEN_THREE: 1000,
            CLOSED_FOUR: 800,
            BLOCK_CLOSED_FOUR: 700,
        };

        let bestMove = { r: -1, c: -1, score: -1 };

        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                if (!currentBoard[r][c]) {
                    let offensiveScore = evaluateMove(r, c, 'O', currentBoard, scores);
                    let defensiveScore = evaluateMove(r, c, 'X', currentBoard, scores);
                    let currentScore = Math.max(offensiveScore, defensiveScore);

                    if (currentScore > bestMove.score) {
                        bestMove = { r, c, score: currentScore };
                    }
                }
            }
        }
        
        if (bestMove.r === -1) {
            const emptyCells = []; for(let r=0; r<BOARD_SIZE; r++) for(let c=0; c<BOARD_SIZE; c++) if(!currentBoard[r][c]) emptyCells.push({r,c});
            return emptyCells[Math.floor(Math.random() * emptyCells.length)];
        }

        return bestMove;
    }, [evaluateMove]);

    const aiMove = useCallback((currentBoard) => {
        if (gameOver.isOver) return;
        let bestMove = findBestMove(currentBoard);
        const { r, c } = bestMove;
        const newBoard = currentBoard.map(row => [...row]);
        newBoard[r][c] = 'O';
        setBoard(newBoard);
        setLastMove({r, c});
        const winningLine = checkWinPure(r, c, 'O', newBoard);
        if (winningLine) {
            handleEndGame('O', winningLine); return;
        }
        if (checkDraw(newBoard)) {
            handleEndGame('draw'); return;
        }
        switchTurn();
    }, [gameOver.isOver, switchTurn, handleEndGame, findBestMove, checkWinPure]);
    
    const handleBuySkin = () => { if (coins >= selectedSkin.price && !ownedSkins.includes(selectedSkin.id)) { setCoins(c => c - selectedSkin.price); setOwnedSkins(o => [...o, selectedSkin.id]); } };
    
    const handleEquipSkin = () => {
        if (ownedSkins.includes(selectedSkin.id)) {
            if (selectedSkin.icon === aiSkin) {
                setShowSkinInUseAlert(true); // Mở popup thay vì alert
                return;
            }
            setPlayerSkin(selectedSkin.icon);
        }
    };
    
    useEffect(() => {
        resetGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const isWinningCell = (r, c) => gameOver.line.some(cell => cell.r === r && cell.c === c);

    return (
        <div className="game-container">
            <div className={`player-panel player ${currentPlayer === 'X' && !gameOver.isOver ? 'active' : ''}`}>
                <div className="player-name">Bạn</div>
                <div className="avatar">👤</div>
                <div className="current-skin"><span>Skin:</span><span className="skin-icon">{playerSkin}</span></div>
            </div>

            <div className="game-area">
                 <div className="controls">
                    <button className="game-button" onClick={resetGame}>Chơi lại</button>
                    <button className="game-button" onClick={() => setShowShop(true)}>🛒 Shop</button>
                    {gameOver.isOver && <button className="game-button gemini" onClick={handleAnalysisClick}>📊 Phân tích</button>}
                </div>
                    <div className={`status-message`}>{statusMessage}</div>
                    <div className="stats-container">
                    <div className="stats-item"><span className="label">Thắng: </span><span>{stats.wins}</span></div>
                    <div className="stats-item"><span className="label">Hòa: </span><span>{stats.draws}</span></div>
                    <div className="stats-item"><span className="label">Thua: </span><span>{stats.losses}</span></div>
                    </div>
                <div className="status-and-timer">
                    <div className="timer-container">
                        <div className={`timer-bar ${timer <= 5 ? 'danger' : timer <= 10 ? 'warning' : ''}`} style={{width: `${(timer / TURN_TIME) * 100}%`}}></div>
                    </div>
                </div>
                <div id="board">
                    {board.map((row, r) => row.map((cell, c) => (
                        <div key={`${r}-${c}`} className={`cell ${cell ? 'placed' : ''} ${lastMove && lastMove.r === r && lastMove.c === c ? 'last-move' : ''} ${isWinningCell(r, c) ? 'win' : ''}`} onClick={() => handleCellClick(r, c)}>
                            <span className={`skin-icon ${cell ? 'visible' : ''}`}>
                                {cell ? (cell === 'X' ? playerSkin : aiSkin) : ''}
                            </span>
                        </div>
                    )))}
                </div>
            </div>
            
            <div className={`player-panel ai-panel ${currentPlayer === 'O' && !gameOver.isOver ? 'active' : ''}`}>
                 <div className={`speech-bubble ${aiBanter ? 'visible' : ''}`}>{aiBanter}</div>
                 <div className="player-name">AI</div>
                <div className="avatar">🤖</div>
                <div className="current-skin"><span>Skin:</span><span className="skin-icon">{aiSkin}</span></div>
            </div>

            <Modal isOpen={showShop} onClose={() => setShowShop(false)}>
                <div className="modal-header">
                    <h2>Shop Skin</h2>
                </div>
                <div className="player-coins">💰 {coins} xu</div>
                <div className="modal-body">
                    <div className="shop-grid">
                        {initialSkins.map(skin => {
                            const isOwned = ownedSkins.includes(skin.id);
                            const isEquipped = playerSkin === skin.icon;
                            return (
                                <div key={skin.id} className={`skin-item ${selectedSkin.id === skin.id ? 'selected' : ''}`} onClick={() => setSelectedSkin(skin)}>
                                    <div className="skin-preview">{skin.icon}</div>
                                    <div className="skin-name">{skin.name}</div>
                                    {isOwned ? ( <button className={`skin-button ${isEquipped ? 'equipped' : 'equip'}`} onClick={handleEquipSkin} disabled={isEquipped}>{isEquipped ? 'Đã trang bị' : 'Trang bị'}</button>
                                    ) : ( <button className="skin-button buy" onClick={handleBuySkin} disabled={coins < skin.price}>{skin.price} xu</button> )}
                                </div>
                            )
                        })}
                    </div>
                </div>
            </Modal>
            
            <Modal isOpen={showAnalysis} onClose={() => setShowAnalysis(false)}>
                <div className="modal-header">
                    <h2>✨ Phân Tích Ván Đấu</h2>
                </div>
                <div className="modal-body">
                    <div className="analysis-body">
                        {isAnalysisLoading ? "AI đang phân tích, vui lòng chờ..." : gameAnalysis}
                    </div>
                </div>
            </Modal>
                        <Modal isOpen={showSkinInUseAlert} onClose={() => setShowSkinInUseAlert(false)}>
                <div className="modal-header">
                    <h2>Không thể trang bị</h2>
                </div>
                <div className="modal-body">
                    <p style={{textAlign: 'center', fontSize: '1.2rem'}}>
                        AI đang dùng skin này, bạn vui lòng chọn một skin khác nhé!
                    </p>
                </div>
            </Modal>

        </div>
    );
}

export default App;
