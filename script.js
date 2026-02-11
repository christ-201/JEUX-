/* --- ÉTAT DU JEU --- */
const GAME_CONFIG = {
    maxPlayers: 5,
    roundTime: 180, // 3 minutes en secondes
    eliminationScore: -10
};

let state = {
    players: [], // { id, name, isBot, score, isOut, currentChoice }
    humanCount: 0,
    botCount: 0,
    round: 0,
    timer: GAME_CONFIG.roundTime,
    intervalId: null,
    activeRules: {
        base: true,
        duplicates: false, // Règle N+1
        exactWin: false,   // Règle N+2
        zeroHundred: false // Règle N+3
    }
};

/* --- GESTION UI --- */
function showSection(id) {
    document.querySelectorAll('section').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
}

function updateCountLabel(val) {
    document.getElementById('count-display').innerText = `${val} Joueur${val > 1 ? 's' : ''}`;
}

/* --- INITIALISATION --- */
function goToRegistration() {
    state.humanCount = parseInt(document.getElementById('player-count').value);

    // Sécurité : Vérifier qu'il y a au moins 1 humain
    if (state.humanCount < 1) {
        alert("Le jeu nécessite au moins un joueur humain pour commencer.");
        return;
    }

    state.botCount = GAME_CONFIG.maxPlayers - state.humanCount;
    
    const container = document.getElementById('registration-forms');
    container.innerHTML = '';

    for (let i = 0; i < state.humanCount; i++) {
        container.innerHTML += `
            <div class="form-group">
                <label>Joueur ${i + 1}</label>
                <input type="text" id="p-name-${i}" placeholder="Nom et Prénom" required>
            </div>
        `;
    }
    
    if (state.botCount > 0) {
        container.innerHTML += `<p style="text-align:center; color:var(--primary); margin-top:1rem;">(${state.botCount} Bot(s) ajouté(s) automatiquement pour compléter les 5 joueurs)</p>`;
    }

    showSection('screen-registration');
}

function startGame() {
    // Création des joueurs humains
    state.players = [];
    for (let i = 0; i < state.humanCount; i++) {
        const nameInput = document.getElementById(`p-name-${i}`).value.trim();
        const name = nameInput || `Joueur ${i+1}`;
        state.players.push(createPlayer(i, name, false));
    }

    // Création des bots
    const botNames = ["Bot Alpha", "Bot Beta", "Bot Gamma", "Bot Delta", "Bot Omega"];
    for (let i = 0; i < state.botCount; i++) {
        state.players.push(createPlayer(state.humanCount + i, botNames[i], true));
    }

    state.round = 1;
    startRound();
}

function createPlayer(id, name, isBot) {
    return {
        id: id,
        name: name,
        isBot: isBot,
        score: 0,
        isOut: false,
        currentChoice: null
    };
}

/* --- DÉROULÉ D'UNE MANCHE --- */
function startRound() {
    // Réinitialiser les choix
    state.players.forEach(p => {
        if (!p.isOut) p.currentChoice = null;
    });

    // Mettre à jour l'affichage des règles
    updateRulesDisplay();

    // Générer l'interface de jeu
    renderGameInterface();

    // Lancer le timer
    state.timer = GAME_CONFIG.roundTime;
    updateTimerDisplay();
    
    if (state.intervalId) clearInterval(state.intervalId);
    state.intervalId = setInterval(() => {
        state.timer--;
        updateTimerDisplay();
        if (state.timer <= 0) {
            endRoundTimer();
        }
    }, 1000);

    showSection('screen-game');
}

function updateRulesDisplay() {
    const list = document.getElementById('active-rules-list');
    let html = `<li>Règle de base : Gagner en étant le plus proche de (Moyenne x 0.8). Perte de 1 point pour les perdants. Élimination à -10 points.</li>`;
    
    if (state.activeRules.duplicates) {
        html += `<li class="new-rule">Règle N+1 (1+ éliminé) : Si deux joueurs choisissent le même chiffre, leurs réponses sont annulées et ils perdent 1 point chacun.</li>`;
    }
    if (state.activeRules.exactWin) {
        html += `<li class="new-rule">Règle N+2 (2+ éliminés) : Si le gagnant trouve le résultat EXACT, les autres perdent 2 points chacun.</li>`;
    }
    if (state.activeRules.zeroHundred) {
        html += `<li class="new-rule">Règle N+3 (3+ éliminés) : En duel (1vs1), si l'un joue 0 et l'autre 100, celui qui joue 100 gagne instantanément.</li>`;
    }
    
    list.innerHTML = html;
}

function renderGameInterface() {
    const grid = document.getElementById('game-player-grid');
    grid.innerHTML = '';

    state.players.forEach(p => {
        if (p.isOut) return; // Ne pas afficher les éliminés

        let inputHtml = '';
        if (p.isBot) {
            inputHtml = `<div style="padding:1rem; color:#aaa;">En attente de la décision du Bot...</div>`;
        } else {
            inputHtml = `<input type="number" id="input-${p.id}" min="0" max="100" placeholder="0-100">`;
        }

        grid.innerHTML += `
            <div class="player-card active" id="card-game-${p.id}">
                <h3>${p.name}</h3>
                <div class="score-badge ${p.score < 0 ? 'score-negative' : ''}">Score: ${p.score}</div>
                <div style="margin-top:1rem;">
                    ${inputHtml}
                </div>
            </div>
        `;
    });
}

function updateTimerDisplay() {
    const m = Math.floor(state.timer / 60).toString().padStart(2, '0');
    const s = (state.timer % 60).toString().padStart(2, '0');
    document.getElementById('timer').innerText = `${m}:${s}`;
}

/* --- FIN DE MANCHE & CALCULS --- */
function endRoundTimer() {
    clearInterval(state.intervalId);
    // Attribuer des chiffres aléatoires à ceux qui n'ont pas joué
    state.players.forEach(p => {
        if (!p.isOut && p.currentChoice === null) {
            p.currentChoice = Math.floor(Math.random() * 101);
        }
    });
    calculateResults();
}

function submitChoices() {
    // Récupérer les entrées humaines
    let allValid = true;
    state.players.forEach(p => {
        if (!p.isOut && !p.isBot) {
            const input = document.getElementById(`input-${p.id}`);
            const val = parseInt(input.value);
            if (isNaN(val) || val < 0 || val > 100) {
                input.style.border = "2px solid red";
                allValid = false;
            } else {
                p.currentChoice = val;
                input.style.border = "none";
            }
        }
    });

    if (!allValid) {
        alert("Veuillez entrer un chiffre valide entre 0 et 100 pour tous les joueurs.");
        return;
    }

    // Les bots choisissent maintenant
    state.players.forEach(p => {
        if (p.isBot && !p.isOut) {
            // Stratégie simple du bot : aléatoire
            p.currentChoice = Math.floor(Math.random() * 101);
        }
    });

    clearInterval(state.intervalId);
    calculateResults();
}

function calculateResults() {
    // 1. Identifier les joueurs actifs
    const activePlayers = state.players.filter(p => !p.isOut);
    const activeCount = activePlayers.length;

    if (activeCount === 0) return; // Sécurité

    // 2. Règle des doublons (Après 1ère élimination)
    const cancelledPlayers = new Set();
    if (state.activeRules.duplicates) {
        const counts = {};
        activePlayers.forEach(p => {
            counts[p.currentChoice] = (counts[p.currentChoice] || 0) + 1;
        });
        activePlayers.forEach(p => {
            if (counts[p.currentChoice] > 1) {
                cancelledPlayers.add(p.id);
            }
        });
    }

    // 3. Règle Zéro vs Cent (Après 3ème élimination - Duel)
    let forcedWinner = null;
    if (state.activeRules.zeroHundred && activeCount === 2) {
        const p1 = activePlayers[0];
        const p2 = activePlayers[1];
        
        if ((p1.currentChoice === 0 && p2.currentChoice === 100)) {
            forcedWinner = p2;
        } else if ((p2.currentChoice === 0 && p1.currentChoice === 100)) {
            forcedWinner = p1;
        }
    }

    // 4. Calcul de la moyenne
    const sum = activePlayers.reduce((acc, p) => acc + p.currentChoice, 0);
    const average = sum / activeCount;
    const target = average * 0.8;

    let winner = null;
    let minDiff = Infinity;

    if (forcedWinner) {
        winner = forcedWinner;
    } else {
        // Chercher le gagnant parmi les NON annulés
        const eligiblePlayers = activePlayers.filter(p => !cancelledPlayers.has(p.id));
        
        if (eligiblePlayers.length > 0) {
            eligiblePlayers.forEach(p => {
                const diff = Math.abs(p.currentChoice - target);
                if (diff < minDiff) {
                    minDiff = diff;
                    winner = p;
                }
            });
        } else {
            // Cas rare : tout le monde a doublonné
            winner = null; 
        }
    }

    // 5. Application des scores et pénalités
    const isExactWin = (winner && minDiff === 0); 

    activePlayers.forEach(p => {
        let roundStatus = ""; 
        let pointsChange = 0;

        // Cas : Réponse annulée (Doublon)
        if (cancelledPlayers.has(p.id)) {
            p.score -= 1;
            pointsChange = -1;
            roundStatus = "Réponse annulée (Doublon)";
        } 
        // Cas : Gagnant
        else if (winner && p.id === winner.id) {
            roundStatus = "VAINQUEUR";
            pointsChange = 0; 
        } 
        // Cas : Perdant standard
        else {
            let penalty = 1;
            // Règle après 2ème élim : Si gagnant exact, autres perdent 2 pts
            if (state.activeRules.exactWin && isExactWin) {
                penalty = 2;
            }
            p.score -= penalty;
            pointsChange = -penalty;
            roundStatus = `Perdu (-${penalty})`;
        }

        p.roundStatus = roundStatus;
        p.roundPoints = pointsChange;
    });

    // 6. Vérification des éliminations (-10)
    let newElimination = false;
    state.players.forEach(p => {
        if (!p.isOut && p.score <= GAME_CONFIG.eliminationScore) {
            p.isOut = true;
            newElimination = true;
        }
    });

    // 7. Mise à jour des règles dynamiques si élimination
    if (newElimination) {
        checkRuleProgression();
    }

    displayResults(average, target, winner, isExactWin);
}

function checkRuleProgression() {
    // Compter le nombre total de joueurs éliminés (isOut = true)
    const eliminatedCount = state.players.filter(p => p.isOut).length;

    // LOGIQUE CUMULATIVE :
    // Si 1 ou plus éliminés -> Règle N+1
    // Si 2 ou plus éliminés -> Règle N+2
    // Si 3 ou plus éliminés -> Règle N+3
    
    if (eliminatedCount >= 1) {
        state.activeRules.duplicates = true; // Règle N+1 activée
    }
    if (eliminatedCount >= 2) {
        state.activeRules.exactWin = true;   // Règle N+2 activée
    }
    if (eliminatedCount >= 3) {
        state.activeRules.zeroHundred = true; // Règle N+3 activée
    }
}

function displayResults(avg, target, winner, isExact) {
    document.getElementById('res-avg').innerText = avg.toFixed(2);
    document.getElementById('res-target').innerText = target.toFixed(2);
    
    const winnerMsg = document.getElementById('res-winner-msg');
    if (winner) {
        winnerMsg.innerHTML = `<span style="color:var(--success)">${winner.name}</span> remporte la manche avec le chiffre ${winner.currentChoice} !`;
        if(isExact && state.activeRules.exactWin) {
            winnerMsg.innerHTML += `<br><small class="new-rule">Coup exact ! Pénalité doublée pour les autres.</small>`;
        }
    } else {
        winnerMsg.innerText = "Aucun gagnant (réponses annulées).";
    }

    const grid = document.getElementById('result-player-grid');
    grid.innerHTML = '';

    state.players.forEach(p => {
        let borderColor = "#3a3a3a";
        if (p.isOut) borderColor = "var(--danger)";
        else if (winner && p.id === winner.id) borderColor = "var(--success)";

        const choiceDisplay = p.currentChoice !== null ? p.currentChoice : "---";
        
        grid.innerHTML += `
            <div class="player-card" style="border-color:${borderColor}">
                <h3>${p.name} ${p.isOut ? '(Éliminé)' : ''}</h3>
                <p>Choix : <strong>${choiceDisplay}</strong></p>
                <p class="${p.roundPoints < 0 ? 'score-negative' : 'highlight'}">
                    ${p.roundStatus}
                </p>
                <div class="score-badge ${p.score < 0 ? 'score-negative' : ''}">Score Total: ${p.score}</div>
            </div>
        `;
    });

    showSection('screen-results');
}

function nextRound() {
    // Vérifier victoire finale (1 joueur restant)
    const activePlayers = state.players.filter(p => !p.isOut);
    
    if (activePlayers.length <= 1) {
        endGame(activePlayers[0]);
    } else {
        state.round++;
        startRound();
    }
}

function endGame(finalWinner) {
    if (finalWinner) {
        document.getElementById('winner-name').innerText = finalWinner.name;
    } else {
        document.getElementById('winner-name').innerText = "Personne ! (Match nul total)";
    }
    showSection('screen-gameover');
}