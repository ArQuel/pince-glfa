class ClawMachineGame {
  constructor() {
    this.canvas = document.getElementById("gameCanvas");
    this.ctx = this.canvas.getContext("2d");
    this.score = 0;
    this.collected = 0;
    this.attempts = 0;
    this.maxAttempts = 10; // Limitation du nombre d'essais
    this.gameState = "playing"; // 'playing', 'finished', 'code_revealed', 'failed'
    this.secretCode = "5981";
    this.showCode = false;
    this.requiredScore = 200; // Points requis pour débloquer le code secret

    // État de la pince (plus petite et plus précise)
    this.claw = {
      x: 400,
      y: 50,
      width: 45, // Pince plus petite
      height: 30, // Plus petite en hauteur aussi
      speed: 2, // Vitesse réduite pour plus de difficulté
      isDropping: false,
      isRetracting: false,
      dropSpeed: 3, // Vitesse de descente réduite
      maxY: 520, // Profondeur ajustée pour atteindre toutes les peluches
      originalY: 50,
      grabbedPlushie: null,
      grabPrecision: 5, // Zone de précision encore plus stricte
    };

    // Peluches à récolter
    this.plushies = [];
    this.plushieColors = [
      "#FF69B4",
      "#87CEEB",
      "#98FB98",
      "#FFB6C1",
      "#DDA0DD",
      "#F0E68C",
    ];
    this.plushieEmojis = ["🧸", "🐻", "🐰", "🦊", "🐱", "🐶", "🐷", "🐸"];

    // Obstacles et objets piège
    this.obstacles = [];
    this.obstacleColors = ["#8B4513", "#696969", "#2F4F4F"];
    this.obstacleEmojis = ["🪨", "⚙️", "🔩"];

    this.keys = {};

    this.initGame();
    this.setupEventListeners();
    this.gameLoop();
  }

  initGame() {
    // Créer plusieurs peluches mais une seule attrapable à la fois
    this.generatePlushies(6);
    // Ajouter quelques obstacles
    this.generateObstacles(3);
  }

  generatePlushies(count) {
    for (let i = 0; i < count; i++) {
      // Types de difficultés différentes
      const difficultyRoll = Math.random();
      let width, height, points, difficulty;

      if (difficultyRoll < 0.4) {
        // 40% - Peluches TRÈS petites (très difficiles)
        width = 12 + Math.random() * 8; // 12-20px (encore plus petites)
        height = 12 + Math.random() * 8;
        points = 90 + Math.random() * 50; // 90-140 points (récompense plus élevée)
        difficulty = "très difficile";
      } else if (difficultyRoll < 0.7) {
        // 30% - Peluches petites (difficiles)
        width = 20 + Math.random() * 12; // 20-32px (plus petites)
        height = 20 + Math.random() * 12;
        points = 50 + Math.random() * 25; // 50-75 points
        difficulty = "difficile";
      } else {
        // 30% - Peluches normales (réduites aussi)
        width = 32 + Math.random() * 15; // 32-47px (plus petites)
        height = 32 + Math.random() * 15;
        points = 25 + Math.random() * 20; // 25-45 points
        difficulty = "normale";
      }

      this.plushies.push({
        x: 60 + Math.random() * 680, // Marges plus sûres
        y: 400 + Math.random() * 80, // Position plus haute pour être attrapables (400-480)
        width: width,
        height: height,
        difficulty: difficulty,
        color:
          this.plushieColors[
            Math.floor(Math.random() * this.plushieColors.length)
          ],
        emoji:
          this.plushieEmojis[
            Math.floor(Math.random() * this.plushieEmojis.length)
          ],
        grabbed: false,
        points: Math.floor(points),
        // Mouvement pour TOUTES les peluches (plus rapide)
        moveSpeed: 0.3 + Math.random() * 0.6, // Mouvement plus rapide
        moveDirection: Math.random() * Math.PI * 2,
        originalX: 0, // Sera défini après la création
        moveRange:
          difficulty === "très difficile"
            ? 50
            : difficulty === "difficile"
            ? 35
            : 20, // Plus d'amplitude
      });

      // Définir la position originale après création
      this.plushies[this.plushies.length - 1].originalX =
        this.plushies[this.plushies.length - 1].x;
    }
  }

  generateObstacles(count) {
    for (let i = 0; i < count; i++) {
      this.obstacles.push({
        x: 60 + Math.random() * 680,
        y: 420 + Math.random() * 60,
        width: 35 + Math.random() * 20, // Un peu plus gros pour être visibles
        height: 35 + Math.random() * 20,
        color:
          this.obstacleColors[
            Math.floor(Math.random() * this.obstacleColors.length)
          ],
        emoji:
          this.obstacleEmojis[
            Math.floor(Math.random() * this.obstacleEmojis.length)
          ],
        grabbed: false,
        isObstacle: true,
        // Mouvement pour tous les obstacles aussi (plus rapide)
        moveSpeed: 0.25 + Math.random() * 0.4, // Plus rapides
        moveDirection: Math.random() * Math.PI * 2,
        originalX: 0, // Sera défini après la création
        moveRange: 25 + Math.random() * 20, // Plus d'amplitude
      });

      // Définir la position originale après création
      this.obstacles[this.obstacles.length - 1].originalX =
        this.obstacles[this.obstacles.length - 1].x;
    }
  }

  setupEventListeners() {
    document.addEventListener("keydown", (e) => {
      this.keys[e.code] = true;
    });

    document.addEventListener("keyup", (e) => {
      this.keys[e.code] = false;
    });
  }

  handleInput() {
    // Ne pas permettre les contrôles si le jeu est terminé
    if (this.gameState !== "playing") return;

    // Déplacement horizontal seulement si la pince n'est pas en action
    if (!this.claw.isDropping && !this.claw.isRetracting) {
      if (this.keys["ArrowLeft"] && this.claw.x > 30) {
        this.claw.x -= this.claw.speed;
      }
      if (this.keys["ArrowRight"] && this.claw.x < this.canvas.width - 90) {
        this.claw.x += this.claw.speed;
      }
    }

    // Déclencher la descente avec ESPACE
    if (
      this.keys["Space"] &&
      !this.claw.isDropping &&
      !this.claw.isRetracting &&
      this.attempts < this.maxAttempts
    ) {
      this.claw.isDropping = true;
      this.attempts++;
      this.keys["Space"] = false; // Éviter la répétition
    }
  }

  updateClaw() {
    if (this.claw.isDropping) {
      this.claw.y += this.claw.dropSpeed;

      // Vérifier les collisions avec les peluches
      this.checkPlushieCollisions();

      // Arrêter la descente et commencer la remontée
      if (this.claw.y >= this.claw.maxY) {
        this.claw.isDropping = false;
        this.claw.isRetracting = true;
      }
    }

    if (this.claw.isRetracting) {
      this.claw.y -= this.claw.dropSpeed;

      // Remonter la peluche attrapée
      if (this.claw.grabbedPlushie) {
        this.claw.grabbedPlushie.y = this.claw.y + 40;
        this.claw.grabbedPlushie.x = this.claw.x + 15;
      }

      // Terminer la remontée
      if (this.claw.y <= this.claw.originalY) {
        this.claw.isRetracting = false;

        // Collecter la peluche si elle a été attrapée
        if (this.claw.grabbedPlushie) {
          this.collectPlushie(this.claw.grabbedPlushie);
          this.claw.grabbedPlushie = null;
        }

        // Vérifier la fin de partie après chaque tentative
        this.checkGameEnd();
      }
    }
  }

  checkPlushieCollisions() {
    let bestCandidate = null;
    let bestDistance = Infinity;

    // Vérifier les peluches
    for (let plushie of this.plushies) {
      if (!plushie.grabbed && this.isColliding(this.claw, plushie)) {
        const clawCenterX = this.claw.x + this.claw.width / 2;
        const plushieCenterX = plushie.x + plushie.width / 2;
        const distance = Math.abs(clawCenterX - plushieCenterX);

        if (distance < bestDistance) {
          bestDistance = distance;
          bestCandidate = plushie;
        }
      }
    }

    // Vérifier les obstacles (priorité sur les peluches si collision)
    for (let obstacle of this.obstacles) {
      if (!obstacle.grabbed && this.isColliding(this.claw, obstacle)) {
        const clawCenterX = this.claw.x + this.claw.width / 2;
        const obstacleCenterX = obstacle.x + obstacle.width / 2;
        const distance = Math.abs(clawCenterX - obstacleCenterX);

        // Les obstacles "capturent" la pince même avec moins de précision
        if (distance <= this.claw.grabPrecision + 8) {
          // Zone de capture des obstacles élargie
          obstacle.grabbed = true;
          this.claw.grabbedPlushie = obstacle;
          return; // Sortir immédiatement si obstacle attrapé
        }
      }
    }

    // Attraper une peluche seulement si pas d'obstacle et précision suffisante
    if (bestCandidate && bestDistance <= this.claw.grabPrecision) {
      bestCandidate.grabbed = true;
      this.claw.grabbedPlushie = bestCandidate;
    }
  }

  isColliding(claw, plushie) {
    return (
      claw.x < plushie.x + plushie.width &&
      claw.x + claw.width > plushie.x &&
      claw.y < plushie.y + plushie.height &&
      claw.y + claw.height > plushie.y
    );
  }

  collectPlushie(item) {
    if (item.isObstacle) {
      // Obstacle attrapé = pas de points, perte de temps !
      const obstacleIndex = this.obstacles.indexOf(item);
      if (obstacleIndex > -1) {
        this.obstacles.splice(obstacleIndex, 1);
        // Régénérer un obstacle pour maintenir la difficulté
        if (this.obstacles.length < 2 && this.attempts < this.maxAttempts) {
          this.generateObstacles(1);
        }
      }
    } else {
      // Peluche attrapée = points !
      const plushieIndex = this.plushies.indexOf(item);
      if (plushieIndex > -1) {
        this.plushies.splice(plushieIndex, 1);
        this.score += item.points;
        this.collected++;
        this.updateUI();

        // Ajouter de nouvelles peluches si il en reste peu
        if (this.plushies.length < 2 && this.attempts < this.maxAttempts) {
          this.generatePlushies(2);
        }
      }
    }

    // Vérifier si le jeu est terminé
    this.checkGameEnd();
  }

  checkGameEnd() {
    // Fin du jeu si plus d'essais
    if (this.attempts >= this.maxAttempts) {
      if (this.score >= this.requiredScore) {
        this.gameState = "finished";
        // Révéler le code secret après quelques secondes
        setTimeout(() => {
          this.gameState = "code_revealed";
          this.showCode = true;
        }, 2000);
      } else {
        this.gameState = "failed";
        // Montrer l'échec après quelques secondes
        setTimeout(() => {
          this.showFailureScreen();
        }, 2000);
      }
    }
  }

  showFailureScreen() {
    // Cette méthode sera utilisée dans drawGameInfo pour afficher l'échec
    this.gameState = "failed_shown";
  }

  updateUI() {
    document.getElementById("score").textContent = this.score;
    document.getElementById("collected").textContent = this.collected;
  }

  draw() {
    // Effacer le canvas
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Dessiner l'arrière-plan de la machine
    this.drawMachine();

    // Dessiner les peluches
    this.drawPlushies();

    // Dessiner les obstacles
    this.drawObstacles();

    // Dessiner la pince
    this.drawClaw();

    // Dessiner le câble
    this.drawCable();

    // Dessiner les informations de jeu
    this.drawGameInfo();

    // Dessiner le code secret si révélé
    if (this.showCode) {
      this.drawSecretCode();
    }
  }

  drawMachine() {
    // Structure de la machine
    this.ctx.fillStyle = "#8B4513";
    this.ctx.fillRect(0, 0, this.canvas.width, 30);

    // Rails de la pince
    this.ctx.fillStyle = "#C0C0C0";
    this.ctx.fillRect(20, 15, this.canvas.width - 40, 10);

    // Sol de la machine
    this.ctx.fillStyle = "#228B22";
    this.ctx.fillRect(0, 540, this.canvas.width, 60);

    // Parois transparentes
    this.ctx.strokeStyle = "#87CEEB";
    this.ctx.lineWidth = 3;
    this.ctx.strokeRect(20, 30, this.canvas.width - 40, 510);
  }

  drawCable() {
    // Câble reliant la structure à la pince
    this.ctx.strokeStyle = "#000";
    this.ctx.lineWidth = 3;
    this.ctx.beginPath();
    this.ctx.moveTo(this.claw.x + 30, 25);
    this.ctx.lineTo(this.claw.x + 30, this.claw.y);
    this.ctx.stroke();
  }

  drawClaw() {
    const clawX = this.claw.x;
    const clawY = this.claw.y;
    const clawCenterX = clawX + this.claw.width / 2;

    // Zone de précision (visible quand la pince descend)
    if (this.claw.isDropping || this.claw.isRetracting) {
      this.ctx.strokeStyle = "#00FF00";
      this.ctx.lineWidth = 2;
      this.ctx.setLineDash([5, 5]);
      this.ctx.strokeRect(
        clawCenterX - this.claw.grabPrecision,
        clawY + this.claw.height,
        this.claw.grabPrecision * 2,
        10
      );
      this.ctx.setLineDash([]);
    }

    // Corps de la pince
    this.ctx.fillStyle = "#FFD700";
    this.ctx.fillRect(clawX, clawY, this.claw.width, this.claw.height);

    // Pinces ouvertes/fermées
    this.ctx.fillStyle = "#FF6347";
    if (this.claw.grabbedPlushie) {
      // Pinces fermées
      this.ctx.fillRect(clawX - 10, clawY + 35, 15, 20);
      this.ctx.fillRect(clawX + this.claw.width - 5, clawY + 35, 15, 20);
    } else {
      // Pinces ouvertes
      this.ctx.fillRect(clawX - 15, clawY + 35, 20, 15);
      this.ctx.fillRect(clawX + this.claw.width - 5, clawY + 35, 20, 15);
    }

    // Détails de la pince
    this.ctx.fillStyle = "#000";
    this.ctx.fillRect(clawX + 10, clawY + 10, 10, 5);
    this.ctx.fillRect(clawX + 40, clawY + 10, 10, 5);

    // Indicateur de centre
    this.ctx.fillStyle = "#FF0000";
    this.ctx.fillRect(clawCenterX - 1, clawY + this.claw.height - 5, 2, 5);
  }

  drawPlushies() {
    this.ctx.font = "28px Arial";
    this.ctx.textAlign = "center";

    for (let plushie of this.plushies) {
      if (!plushie.grabbed) {
        // Corps de la peluche avec bordure
        this.ctx.fillStyle = plushie.color;
        this.ctx.fillRect(plushie.x, plushie.y, plushie.width, plushie.height);

        // Bordure de la peluche
        this.ctx.strokeStyle = "#333";
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(
          plushie.x,
          plushie.y,
          plushie.width,
          plushie.height
        );

        // Emoji sur la peluche
        this.ctx.fillText(
          plushie.emoji,
          plushie.x + plushie.width / 2,
          plushie.y + plushie.height - 8
        );

        // Badge de points stylisé
        const badgeX = plushie.x + plushie.width / 2;
        const badgeY = plushie.y - 8;
        const badgeWidth = 35;
        const badgeHeight = 16;

        // Fond du badge
        this.ctx.fillStyle = "#FFD700";
        this.ctx.fillRect(
          badgeX - badgeWidth / 2,
          badgeY - badgeHeight / 2,
          badgeWidth,
          badgeHeight
        );

        // Bordure du badge
        this.ctx.strokeStyle = "#B8860B";
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(
          badgeX - badgeWidth / 2,
          badgeY - badgeHeight / 2,
          badgeWidth,
          badgeHeight
        );

        // Texte des points
        this.ctx.fillStyle = "#000";
        this.ctx.font = "bold 12px Arial";
        this.ctx.fillText(plushie.points + "pts", badgeX, badgeY + 4);

        // Remettre la police pour les emojis
        this.ctx.font = "28px Arial";
      }
    }

    // Dessiner la peluche attrapée
    if (this.claw.grabbedPlushie) {
      const plushie = this.claw.grabbedPlushie;

      // Corps avec bordure
      this.ctx.fillStyle = plushie.color;
      this.ctx.fillRect(plushie.x, plushie.y, plushie.width, plushie.height);
      this.ctx.strokeStyle = "#333";
      this.ctx.lineWidth = 2;
      this.ctx.strokeRect(plushie.x, plushie.y, plushie.width, plushie.height);

      // Emoji
      this.ctx.fillText(
        plushie.emoji,
        plushie.x + plushie.width / 2,
        plushie.y + plushie.height - 8
      );
    }
  }

  drawObstacles() {
    this.ctx.font = "20px Arial";
    this.ctx.textAlign = "center";

    for (let obstacle of this.obstacles) {
      if (!obstacle.grabbed) {
        // Effet de danger avec forme hexagonale et dégradé
        const centerX = obstacle.x + obstacle.width / 2;
        const centerY = obstacle.y + obstacle.height / 2;

        // Ombre de danger
        this.ctx.fillStyle = "rgba(255, 0, 0, 0.3)";
        this.ctx.fillRect(
          obstacle.x - 2,
          obstacle.y - 2,
          obstacle.width + 4,
          obstacle.height + 4
        );

        // Corps principal avec dégradé sombre
        this.ctx.fillStyle = obstacle.color;
        this.ctx.fillRect(
          obstacle.x,
          obstacle.y,
          obstacle.width,
          obstacle.height
        );

        // Bordure rouge épaisse clignotante
        const time = Date.now() / 200;
        const intensity = Math.sin(time) * 0.3 + 0.7;
        this.ctx.strokeStyle = `rgba(255, 0, 0, ${intensity})`;
        this.ctx.lineWidth = 4;
        this.ctx.strokeRect(
          obstacle.x,
          obstacle.y,
          obstacle.width,
          obstacle.height
        );

        // Croix de danger au lieu de bordure simple
        this.ctx.strokeStyle = "#FF0000";
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        // Croix diagonale
        this.ctx.moveTo(obstacle.x, obstacle.y);
        this.ctx.lineTo(
          obstacle.x + obstacle.width,
          obstacle.y + obstacle.height
        );
        this.ctx.moveTo(obstacle.x + obstacle.width, obstacle.y);
        this.ctx.lineTo(obstacle.x, obstacle.y + obstacle.height);
        this.ctx.stroke();

        // Emoji d'obstacle plus petit
        this.ctx.fillStyle = "#000";
        this.ctx.font = "18px Arial";
        this.ctx.fillText(obstacle.emoji, centerX, centerY + 6);

        // Indicateur de danger stylisé
        this.ctx.fillStyle = "#FFFFFF";
        this.ctx.strokeStyle = "#FF0000";
        this.ctx.lineWidth = 2;
        this.ctx.font = "bold 11px Arial";

        // Fond blanc pour le texte
        const textWidth = 26;
        this.ctx.fillRect(
          centerX - textWidth / 2,
          obstacle.y - 16,
          textWidth,
          12
        );
        this.ctx.strokeRect(
          centerX - textWidth / 2,
          obstacle.y - 16,
          textWidth,
          12
        );

        // Texte "⚠️" au lieu de "PIÈGE"
        this.ctx.fillStyle = "#FF0000";
        this.ctx.fillText("⚠️", centerX, obstacle.y - 7);

        this.ctx.font = "20px Arial";
      }
    }

    // Dessiner l'obstacle attrapé avec effet encore plus dramatique
    if (this.claw.grabbedPlushie && this.claw.grabbedPlushie.isObstacle) {
      const obstacle = this.claw.grabbedPlushie;

      // Effet de pulsation rouge
      const time = Date.now() / 100;
      const pulse = Math.sin(time) * 5 + 5;

      // Ombre rouge pulsante
      this.ctx.fillStyle = "rgba(255, 0, 0, 0.5)";
      this.ctx.fillRect(
        obstacle.x - pulse,
        obstacle.y - pulse,
        obstacle.width + pulse * 2,
        obstacle.height + pulse * 2
      );

      // Corps avec bordure
      this.ctx.fillStyle = obstacle.color;
      this.ctx.fillRect(
        obstacle.x,
        obstacle.y,
        obstacle.width,
        obstacle.height
      );
      this.ctx.strokeStyle = "#FF0000";
      this.ctx.lineWidth = 5;
      this.ctx.strokeRect(
        obstacle.x,
        obstacle.y,
        obstacle.width,
        obstacle.height
      );

      // Emoji
      this.ctx.fillStyle = "#000";
      this.ctx.fillText(
        obstacle.emoji,
        obstacle.x + obstacle.width / 2,
        obstacle.y + obstacle.height / 2 + 6
      );
    }
  }

  drawGameInfo() {
    // Afficher les tentatives restantes
    this.ctx.fillStyle = "#000";
    this.ctx.font = "20px Arial";
    this.ctx.textAlign = "left";
    const remainingAttempts = this.maxAttempts - this.attempts;
    this.ctx.fillText(`Essais restants: ${remainingAttempts}`, 50, 580);

    // Afficher la progression vers le code secret
    const progressPercentage = Math.min(
      (this.score / this.requiredScore) * 100,
      100
    );
    this.ctx.fillStyle = progressPercentage >= 100 ? "#00FF00" : "#FF8C00";
    this.ctx.fillText(
      `Objectif: ${this.score}/${this.requiredScore} (${Math.round(
        progressPercentage
      )}%)`,
      280,
      555
    );

    // Barre de progression (repositionnée plus bas)
    const barWidth = 180;
    const barHeight = 12;
    const barX = 280;
    const barY = 565;

    // Fond de la barre
    this.ctx.fillStyle = "#333";
    this.ctx.fillRect(barX, barY, barWidth, barHeight);

    // Progression
    this.ctx.fillStyle = progressPercentage >= 100 ? "#00FF00" : "#FF8C00";
    this.ctx.fillRect(
      barX,
      barY,
      (barWidth * progressPercentage) / 100,
      barHeight
    );

    // Bordure
    this.ctx.strokeStyle = "#000";
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(barX, barY, barWidth, barHeight);

    // Messages de jeu selon l'état
    this.ctx.textAlign = "center";
    if (this.gameState === "finished" && !this.showCode) {
      this.ctx.fillStyle = "#00FF00";
      this.ctx.font = "24px Arial";
      this.ctx.fillText(
        "🎉 OBJECTIF ATTEINT ! Calcul du code secret...",
        400,
        150
      );
    } else if (
      this.gameState === "failed" &&
      this.gameState !== "failed_shown"
    ) {
      this.ctx.fillStyle = "#FF0000";
      this.ctx.font = "24px Arial";
      this.ctx.fillText("❌ ÉCHEC ! Score insuffisant...", 400, 150);
    } else if (this.gameState === "failed_shown") {
      this.drawFailureScreen();
    } else if (remainingAttempts === 0 && this.gameState === "playing") {
      this.checkGameEnd();
    }

    // Indicateur de précision
    this.ctx.fillStyle = "#000";
    this.ctx.font = "16px Arial";
    this.ctx.textAlign = "right";
    this.ctx.fillText(`Précision: ±${this.claw.grabPrecision}px`, 750, 580);
  }

  drawSecretCode() {
    // Fond pour le code secret
    this.ctx.fillStyle = "rgba(0, 0, 0, 0.8)";
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Code secret
    this.ctx.fillStyle = "#FFD700";
    this.ctx.font = "48px Arial";
    this.ctx.textAlign = "center";
    this.ctx.fillText("🎉 CODE SECRET RÉVÉLÉ 🎉", 400, 200);

    this.ctx.fillStyle = "#FFFFFF";
    this.ctx.font = "72px Arial";
    this.ctx.fillText(this.secretCode, 400, 300);

    this.ctx.fillStyle = "#90EE90";
    this.ctx.font = "24px Arial";
    this.ctx.fillText("Félicitations ! Tu as réussi le défi !", 400, 400);
    this.ctx.fillText(
      `Score final: ${this.score} | Peluches: ${this.collected}`,
      400,
      450
    );
  }

  drawFailureScreen() {
    // Fond pour l'écran d'échec
    this.ctx.fillStyle = "rgba(0, 0, 0, 0.8)";
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Message d'échec
    this.ctx.fillStyle = "#FF6B6B";
    this.ctx.font = "48px Arial";
    this.ctx.textAlign = "center";
    this.ctx.fillText("💥 MISSION ÉCHOUÉE 💥", 400, 200);

    this.ctx.fillStyle = "#FFFFFF";
    this.ctx.font = "24px Arial";
    this.ctx.fillText(
      "Score insuffisant pour débloquer le code secret",
      400,
      280
    );
    this.ctx.fillText(
      `Score obtenu: ${this.score}/${this.requiredScore}`,
      400,
      320
    );

    this.ctx.fillStyle = "#FFB74D";
    this.ctx.font = "20px Arial";
    this.ctx.fillText("Rechargez la page pour réessayer", 400, 380);

    // Pourcentage atteint
    const percentage = Math.round((this.score / this.requiredScore) * 100);
    this.ctx.fillStyle = "#90CAF9";
    this.ctx.fillText(`Vous étiez à ${percentage}% de réussir !`, 400, 420);
  }

  updateMovingObjects() {
    // Faire bouger TOUTES les peluches
    for (let plushie of this.plushies) {
      if (!plushie.grabbed) {
        plushie.moveDirection += 0.03; // Rotation plus rapide
        const offsetX = Math.sin(plushie.moveDirection) * plushie.moveRange;
        plushie.x = plushie.originalX + offsetX;

        // S'assurer qu'elle reste dans les limites
        plushie.x = Math.max(60, Math.min(720, plushie.x));
      }
    }

    // Faire bouger tous les obstacles aussi
    for (let obstacle of this.obstacles) {
      if (!obstacle.grabbed) {
        obstacle.moveDirection += 0.035; // Encore plus rapide pour plus de difficulté
        const offsetX = Math.sin(obstacle.moveDirection) * obstacle.moveRange;
        obstacle.x = obstacle.originalX + offsetX;

        // S'assurer qu'il reste dans les limites
        obstacle.x = Math.max(60, Math.min(720, obstacle.x));
      }
    }
  }

  gameLoop() {
    this.handleInput();
    this.updateClaw();
    this.updateMovingObjects();
    this.draw();
    requestAnimationFrame(() => this.gameLoop());
  }
}

// Démarrer le jeu
window.addEventListener("load", () => {
  new ClawMachineGame();
});
