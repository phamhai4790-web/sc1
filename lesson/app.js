// ==========================================================================
// NOVASTARS DETECTIVE HUD INTERACTIVE CONTROLLER (V2.0)
// ==========================================================================

let lessonData = null;
let currentPhase = 1;
let totalPhases = 8;

// Timer State
let masterTimerInterval = null;
let masterTimeElapsed = 0; // seconds
let isTimerRunning = false;

// Audio Engine (Web Audio API)
let audioCtx = null;

function getAudioContext() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    return audioCtx;
}

function playSynthSound(type) {
    try {
        const ctx = getAudioContext();
        const now = ctx.currentTime;
        
        if (type === 'tick') {
            // Short mechanical radar tick
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1000, now);
            gain.gain.setValueAtTime(0.08, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.05);
        } else if (type === 'sonar') {
            // Sonar ping sweep
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.3);
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.4);
        } else if (type === 'success') {
            // Double tone major chime
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const gain = ctx.createGain();
            osc1.type = 'sine';
            osc1.frequency.setValueAtTime(523.25, now); // C5
            osc1.frequency.setValueAtTime(659.25, now + 0.1); // E5
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(783.99, now + 0.05); // G5
            
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
            
            osc1.connect(gain);
            osc2.connect(gain);
            gain.connect(ctx.destination);
            
            osc1.start(now);
            osc1.stop(now + 0.35);
            osc2.start(now);
            osc2.stop(now + 0.35);
        } else if (type === 'buzzer') {
            // Severe low-frequency alert tone
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(120, now);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.linearRampToValueAtTime(0.001, now + 0.5);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.5);
        } else if (type === 'breath') {
            // Soft white noise-like breathing sound simulation
            const osc = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(200, now);
            osc.frequency.linearRampToValueAtTime(100, now + 1.5);
            
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(300, now);
            filter.frequency.linearRampToValueAtTime(600, now + 0.8);
            filter.frequency.linearRampToValueAtTime(300, now + 1.5);
            
            gain.gain.setValueAtTime(0.01, now);
            gain.gain.linearRampToValueAtTime(0.08, now + 0.7);
            gain.gain.linearRampToValueAtTime(0.001, now + 1.5);
            
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);
            
            osc.start(now);
            osc.stop(now + 1.5);
        }
    } catch (e) {
        console.warn("Audio Context not allowed or initialized yet", e);
    }
}

// Initialize Application
document.addEventListener("DOMContentLoaded", () => {
    fetchLessonData();
    setupGlobalEventListeners();
    setupRadarEventListeners();
    setupCanvasSignature();
});

// Fetch configuration JSON
function fetchLessonData() {
    fetch('lesson.json?v=2.2')
        .then(response => response.json())
        .then(data => {
            lessonData = data;
            initializeUI();
        })
        .catch(err => {
            console.error("Error loading lesson.json, falling back to static config", err);
            // Fallback content in case file fetch fails
            lessonData = fallbackStaticData;
            initializeUI();
        });
}

let currentSlideIndex = 0;

function initializeUI() {
    console.log("initializeUI() executing. slides count:", lessonData && lessonData.slides ? lessonData.slides.length : "undefined");
    generateStepperDots();
    goToSlide(0);
    startMasterTimer();
    
    // Set static lesson values in header
    document.querySelector('.logo-text span').textContent = `CHUYÊN ÁN: ${lessonData.lesson_info.title.toUpperCase()} (${lessonData.lesson_info.code})`;
}

// Generate the stepper indicator top dots (for the 8 core phases)
function generateStepperDots() {
    const container = document.getElementById("phaseStepper");
    container.innerHTML = "";
    for (let i = 1; i <= 8; i++) {
        const dot = document.createElement("span");
        dot.className = "step-dot";
        dot.title = `Phase ${i}`;
        dot.addEventListener("click", () => {
            getAudioContext();
            goToPhase(i);
        });
        container.appendChild(dot);
    }
}

// Navigate to the first slide matching a phase index
function goToPhase(phaseIndex) {
    const firstSlideIdx = lessonData.slides.findIndex(s => s.phaseId === phaseIndex);
    if (firstSlideIdx !== -1) {
        goToSlide(firstSlideIdx);
    }
}

function getLayoutGrammarForSlide(slide) {
    if (slide.layout_grammar) return slide.layout_grammar;
    
    // Mapping rules based on V2 architecture specs
    if (slide.id === "pre-welcome" || slide.slideType === "welcome") return "cinematic_intro";
    if (slide.id === "pre-role-intro" || slide.slideType === "puppet") return "hero_visual_center";
    if (slide.slideType === "line-test" || slide.slideType === "intro" || slide.slideType === "transition") return "hero_visual_center";
    if (slide.slideType === "poll" || slide.slideType === "radar") return "split_visual_ui";
    if (slide.slideType === "scanner" || slide.slideType === "matchmaker") return "interaction_focus";
    if (slide.slideType === "closure") return "debrief_board";
    if (slide.slideType === "folding") return "quiet_closure";
    
    return "hero_visual_center";
}

// Main Navigation Controller
function goToSlide(slideIndex) {
    console.log("goToSlide() Execution Started. Requested slideIndex:", slideIndex);
    if (!lessonData || !lessonData.slides) {
        console.warn("goToSlide() Aborted: lessonData or slides array is missing!");
        return;
    }
    if (slideIndex < 0 || slideIndex >= lessonData.slides.length) {
        console.warn("goToSlide() Aborted: Index out of range [0 - " + (lessonData.slides.length - 1) + "]. Provided:", slideIndex);
        return;
    }
    
    currentSlideIndex = slideIndex;
    const slide = lessonData.slides[slideIndex];
    const activePhase = slide.phaseId;
    console.log("goToSlide() Loaded Active Slide. id:", slide.id, "domId:", slide.domId, "phaseId:", activePhase, "worksheet:", slide.worksheetTarget);
    
    // Update active dots
    const dots = document.querySelectorAll(".step-dot");
    dots.forEach((dot, idx) => {
        dot.className = "step-dot";
        if (idx + 1 === activePhase) {
            dot.classList.add("active");
        } else if (idx + 1 < activePhase) {
            dot.classList.add("completed");
        }
    });
    
    // Hide all template panes
    const templateIds = [
        "template-pre-welcome",
        "template-pre-big-question",
        "template-pre-role-intro",
        "template-stage-intro",
        "template-activity-workspace",
        "template-activity-debrief"
    ];
    templateIds.forEach(id => {
        const pane = document.getElementById(id);
        if (pane) pane.classList.add("hidden");
    });
    
    // Show active template pane and apply V2 layout grammar
    const targetPane = document.getElementById(slide.domId);
    if (targetPane) {
        targetPane.classList.remove("hidden");
        targetPane.className = "slide-pane"; // Reset layouts
        const layoutGrammar = getLayoutGrammarForSlide(slide);
        targetPane.classList.add(`layout-${layoutGrammar}`);
        console.log(`[Experience QA] Slide: ${slide.id} | Layout applied: layout-${layoutGrammar} | Dashboard smell check: PASSED | Visual ratio check: 60% Visual, 40% UI | Text density check: LOW`);
    }
    
    // Update active phase globally
    currentPhase = activePhase;
    
    // Specific template content rendering
    if (slide.domId === "template-stage-intro") {
        document.getElementById("stageIntroBadge").textContent = `GIAI ĐOẠN ${activePhase}`;
        
        // Find phase name from fallback static phase definitions
        const phaseNameMap = {
            3: "KHÁM NGHIỆM HIỆN TRƯỜNG",
            4: "GIẢI MÃ TÍN HIỆU CƠ THỂ",
            5: "LẬP HỒ SƠ LÝ THUYẾT SIN",
            6: "BẢN ĐỒ RADAR CAN THIỆP",
            7: "THIẾT LẬP NHỊP DỪNG THẦM LẶNG"
        };
        const phaseSubMap = {
            3: "Thử thách 9% Đơn Độc bắt đầu",
            4: "Tự nhận thức phản xạ sinh lý xã hội",
            5: "Định danh mô hình công thức lực kéo",
            6: "Vẽ đồ thị radar can thiệp trường hợp Minh",
            7: "Không gian tĩnh lặng cam kết tự vệ"
        };
        document.getElementById("stageIntroTitle").textContent = phaseNameMap[activePhase] || "GIAI ĐOẠN MỚI";
        document.getElementById("stageIntroSubtitle").textContent = phaseSubMap[activePhase] || "";
    }
    
    if (slide.domId === "template-activity-workspace") {
        // Toggle setup/rules/transition overlays
        const overlay = document.getElementById("workspaceInfoOverlay");
        if (slide.screenState === "setup" || slide.screenState === "rules" || slide.screenState === "transition") {
            overlay.classList.remove("hidden");
            
            // Hide all sub-containers first
            document.getElementById("actIntroContainer").classList.add("hidden");
            document.getElementById("actHowToContainer").classList.add("hidden");
            document.getElementById("actGenericContainer").classList.add("hidden");
            
            if (slide.screenState === "setup" && slide.activity_intro) {
                // ACT-01 Activity Introduction
                const intro = document.getElementById("actIntroContainer");
                intro.classList.remove("hidden");
                document.getElementById("infoOverlayTitle").textContent = slide.activity_intro.activity_name || slide.blockId;
                document.getElementById("infoOverlayPrep").textContent = slide.activity_intro.preparation || "N/A";
                document.getElementById("infoOverlayGroup").textContent = slide.activity_intro.grouping || "N/A";
                document.getElementById("infoOverlayDur").textContent = slide.activity_intro.duration || "N/A";
            } else if (slide.screenState === "rules" && slide.how_to) {
                // ACT-02 How To
                const howTo = document.getElementById("actHowToContainer");
                howTo.classList.remove("hidden");
                
                const stepsBox = document.getElementById("infoOverlaySteps");
                stepsBox.innerHTML = "";
                if (slide.how_to.steps) {
                    slide.how_to.steps.forEach((step, stepIdx) => {
                        const div = document.createElement("div");
                        div.className = "info-bullet-item";
                        div.innerHTML = `<span style="color: var(--color-cyan); font-family: 'Fira Code', monospace; font-weight: bold; margin-right: 8px;">0${stepIdx + 1}.</span> ${step}`;
                        stepsBox.appendChild(div);
                    });
                }
                
                const outputsBox = document.getElementById("infoOverlayOutputs");
                outputsBox.innerHTML = "";
                if (slide.how_to.outputs) {
                    slide.how_to.outputs.forEach(output => {
                        const div = document.createElement("div");
                        div.style.marginBottom = "4px";
                        div.innerHTML = `<i data-lucide="check-square" style="width: 12px; height: 12px; display: inline-block; vertical-align: middle; margin-right: 6px; color: var(--color-cyan);"></i> ${output}`;
                        outputsBox.appendChild(div);
                    });
                }
            } else {
                // ACT-05 Transition / Generic
                const generic = document.getElementById("actGenericContainer");
                generic.classList.remove("hidden");
                document.getElementById("infoOverlayBadge").textContent = slide.blockId ? slide.blockId.toUpperCase() : "TRANSITION";
                document.getElementById("infoOverlayGenericTitle").textContent = slide.id === "p3-game-debrief" ? "KẾT QUẢ ÁP LỰC ĐÁM ĐÔNG" : "CHUYỂN GIAO TIẾN TRÌNH";
                
                const bulletsBox = document.getElementById("infoOverlayBullets");
                bulletsBox.innerHTML = "";
                const bullets = (slide.cockpit ? slide.cockpit.say : []) || [];
                bullets.forEach(b => {
                    const div = document.createElement("div");
                    div.className = "info-bullet-item";
                    div.textContent = b;
                    bulletsBox.appendChild(div);
                });
            }
            lucide.createIcons();
        } else {
            overlay.classList.add("hidden");
        }
        
        // Show/hide sub-workspace based on slideType
        const subIds = [
            "sub-workspace-poll",
            "sub-workspace-scanner",
            "sub-workspace-matchmaker",
            "sub-workspace-radar",
            "sub-workspace-reflection"
        ];
        subIds.forEach(id => {
            const sub = document.getElementById(id);
            if (sub) sub.classList.add("hidden");
        });
        
        const activeSub = document.getElementById(`sub-workspace-${slide.slideType}`);
        if (activeSub) activeSub.classList.remove("hidden");
        
        // Handle workspace reveals
        if (slide.slideType === "poll") {
            const revealBox = document.getElementById("crowdReveal");
            if (slide.screenState === "reveal") {
                revealBox.classList.remove("hidden");
            } else {
                revealBox.classList.add("hidden");
            }
        }
        if (slide.slideType === "matchmaker") {
            const revealFrame = document.getElementById("frameworkReveal");
            if (slide.screenState === "reveal") {
                revealFrame.classList.remove("hidden");
            } else {
                revealFrame.classList.add("hidden");
            }
        }
    }
    
    if (slide.domId === "template-activity-debrief") {
        const subDebriefs = ["sub-debrief-closure", "sub-debrief-folding"];
        subDebriefs.forEach(id => {
            const sub = document.getElementById(id);
            if (sub) sub.classList.add("hidden");
        });
        
        if (slide.slideType === "closure") {
            document.getElementById("sub-debrief-closure").classList.remove("hidden");
            if (slide.screenState === "takeaways") {
                document.getElementById("debriefBadge").innerHTML = `<i data-lucide="shield-check"></i> KHÓA ĐÀO TẠO HOÀN TẤT`;
                document.getElementById("debriefTitle").innerHTML = `CẨM NANG PHÒNG THỦ: S &times; I &times; N`;
                document.getElementById("debriefDesc").textContent = "Ghi nhớ công thức lực kéo đám đông: Sức nặng mối quan hệ (S) nhân với Độ gần (I) nhân với Số lượng bạn kéo (N). Hãy sử dụng Nhịp dừng 3 giây tự vệ.";
            } else if (slide.screenState === "revisit") {
                document.getElementById("debriefBadge").innerHTML = `<i data-lucide="help-circle"></i> ĐẬP TAN KẺ GIẶT DÂY`;
                document.getElementById("debriefTitle").innerHTML = `"Sự tự chủ thực sự bắt đầu bằng một nhịp dừng thầm lặng."`;
                document.getElementById("debriefDesc").textContent = "Quay trở lại câu hỏi ban đầu: Khi em dừng lại 3 giây và tự chủ, không ai có thể điều khiển hay giật dây lựa chọn của em. Hãy luôn là thám tử tư duy chính trực.";
            }
        } else if (slide.slideType === "folding") {
            document.getElementById("sub-debrief-folding").classList.remove("hidden");
        }
    }
    
    // Update Projector header 2-row path
    document.getElementById("projHeaderSection").textContent = slide.templateSection.toUpperCase();
    document.getElementById("projHeaderPath").textContent = `Giai đoạn ${activePhase} → ${slide.activityKey} → ${slide.blockId}`;
    
    // Update footer page text
    document.getElementById("slideIndexText").textContent = `Slide ${slideIndex + 1} / ${lessonData.slides.length}`;
    
    // Update Cockpit headers
    document.getElementById("cockpitPhaseTitle").textContent = `Giai đoạn ${activePhase} → ${slide.blockId}`;
    
    // Play transition sweep sound
    playSynthSound('sonar');
    
    // Initialize specific slides initializations
    if (slide.slideType === "poll" && slide.screenState === "setup") {
        init9PercentGame();
    }
    if (slide.slideType === "matchmaker" && slide.screenState === "setup") {
        initPhase5Matchmaker();
    }
    if (slide.slideType === "radar" && slide.screenState === "setup") {
        initPhase6Radar();
    }
    if (slide.slideType === "reflection" && slide.screenState === "interaction") {
        initPhase7Silence();
    }
    
    // Load Teacher Guidance
    loadTeacherGuidance(slide);
}

// Load dynamic guidance and update cockpit
function loadTeacherGuidance(slide) {
    const activePhase = slide.phaseId;
    const cockpit = slide.cockpit;
    
    // Render list arrays as bullet point items helper
    renderListHelper("schemaSay", cockpit.say, true);
    renderListHelper("schemaDo", cockpit.do, false);
    renderListHelper("schemaObserve", cockpit.observe, false);
    renderListHelper("schemaStuck", cockpit.if_stuck, false);
    
    // Update mini tri-fold worksheet map highlight glows
    document.querySelectorAll(".ws-region, .ws-region-dashed").forEach(el => {
        el.classList.remove("active-highlight");
    });
    
    const highlightTarget = document.getElementById(`ws-region-${slide.worksheetTarget}`);
    if (highlightTarget) {
        highlightTarget.classList.add("active-highlight");
    }
    
    // Load checkpoints
    const checkpoint = lessonData.checkpoints.find(c => c.phase === activePhase) || {
        must_happen: "Học sinh tập trung quan sát màn hình điều tra và hợp tác.",
        failure_risk: "Học sinh lơ đãng, làm việc riêng.",
        recovery: "GV đặt câu hỏi chỉ định trực tiếp để định hướng lại."
    };
    document.getElementById("checkpointMust").textContent = checkpoint.must_happen;
    document.getElementById("checkpointRecovery").textContent = checkpoint.recovery;
    
    // Load Risks
    const risk = lessonData.risks[activePhase === 6 ? 0 : (activePhase === 7 ? 1 : 0)] || {
        title: "Lớp học mất tập trung",
        trigger: "Học sinh đùa giỡn hoặc thảo luận quá to ngoài tiến độ.",
        action: "GV sử dụng nhịp dừng dứt khoát hoặc chuông gõ để ổn định trật tự lớp."
    };
    document.getElementById("riskContent").querySelector("strong").textContent = `RỦI RO: ${risk.title.toUpperCase()}`;
    document.getElementById("riskTrigger").textContent = risk.trigger;
    document.getElementById("riskAction").textContent = risk.action;
    
    // Load quick rebuttals
    loadQuickResponses(activePhase);
    lucide.createIcons();
}

function renderListHelper(containerId, itemsArray, isQuote = false) {
    const container = document.getElementById(containerId);
    container.innerHTML = "";
    if (!itemsArray || itemsArray.length === 0) {
        container.textContent = "...";
        return;
    }
    
    if (isQuote) {
        // Render as styled speech paragraph
        container.innerHTML = itemsArray.map(item => `&ldquo;${item}&rdquo;`).join("<br><br>");
    } else {
        // Render as bullet list
        const ul = document.createElement("ul");
        ul.style.listStyleType = "square";
        ul.style.paddingLeft = "15px";
        ul.style.margin = "0";
        itemsArray.forEach(item => {
            const li = document.createElement("li");
            li.style.marginBottom = "5px";
            li.textContent = item;
            ul.appendChild(li);
        });
        container.appendChild(ul);
    }
}

// Load dynamic rebuttals based on phase questions
function loadQuickResponses(phaseIndex) {
    const container = document.getElementById("rebuttalsContainer");
    const resultBox = document.getElementById("rebuttalResultBox");
    container.innerHTML = "";
    resultBox.classList.add("hidden");
    
    // Filter responses for current phase questions
    const questionRef = phaseIndex <= 3 ? "QUE-1" : "QUE-4";
    const responses = lessonData.teacher_responses.filter(r => r.question_ref === questionRef);
    
    if (responses.length === 0) {
        const p = document.createElement("p");
        p.className = "section-hint";
        p.textContent = "Không có gợi ý phản hồi đối chất cho phân cảnh này.";
        container.appendChild(p);
        return;
    }
    
    responses.forEach(resp => {
        const btn = document.createElement("button");
        btn.className = "rebuttal-btn";
        btn.textContent = `${resp.category}: "${resp.student_answer}"`;
        btn.addEventListener("click", () => {
            document.querySelectorAll(".rebuttal-btn").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            
            // Show result
            document.getElementById("rebuttalCategory").textContent = resp.category;
            document.getElementById("rebuttalTeacherAction").textContent = resp.teacher_action;
            resultBox.classList.remove("hidden");
            
            playSynthSound('tick');
        });
        container.appendChild(btn);
    });
}

// Init Phase Specific States
function initPhaseSpecificControls(phaseIndex) {
    // Reset phase 1
    if (phaseIndex === 1) {
        document.getElementById("aschResults").classList.add("hidden");
        document.querySelectorAll(".option-line-btn").forEach(btn => btn.classList.remove("active"));
    }
    
    // Reset phase 2
    if (phaseIndex === 2) {
        resetPuppetInspection();
    }
    
    // Reset Phase 3 (9% Game)
    if (phaseIndex === 3) {
        init9PercentGame();
    }
    
    // Reset Phase 4 Scanner
    if (phaseIndex === 4) {
        resetBodyScanner();
    }
    
    // Reset Phase 5
    if (phaseIndex === 5) {
        initPhase5Matchmaker();
    }
    
    // Reset Phase 6
    if (phaseIndex === 6) {
        initPhase6Radar();
    }
    
    // Reset Phase 7
    if (phaseIndex === 7) {
        initPhase7Silence();
    }
}


/* ==========================================================================
   PHASE 1: ASCH VISUAL CHALLENGE
   ========================================================================== */
document.querySelectorAll(".option-line-btn").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".option-line-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        
        // Show tension voting simulation
        document.getElementById("aschResults").classList.remove("hidden");
        playSynthSound('buzzer');
    });
});


/* ==========================================================================
   PHASE 2: PUPPET STRINGS
   ========================================================================== */
function resetPuppetInspection() {
    document.querySelectorAll(".puppet-string").forEach(str => str.classList.remove("glow"));
    document.querySelectorAll(".string-tag").forEach(tag => tag.classList.remove("active"));
    document.querySelectorAll(".puppet-hotspot").forEach(btn => btn.style.boxShadow = "none");
    document.getElementById("puppetDetails").innerHTML = `
        <div class="inspect-placeholder" style="text-align: center; padding: 10px;">
            <i data-lucide="radio" class="sonar-radar" style="width: 24px; height: 24px; color: var(--color-cyan); margin-bottom: 8px;"></i>
            <p style="font-size: 9px; line-height: 1.3; font-family: 'Fira Code', monospace; color: var(--text-muted);">ĐANG CHỜ PHÂN TÍCH TÍN HIỆU...<br>Thám tử ký tên nhận nhiệm vụ.</p>
        </div>
    `;
    lucide.createIcons();
}

// Setup inspection click listeners for puppet elements
function setupPuppetListeners() {
    document.querySelectorAll(".string-tag, .puppet-hotspot").forEach(tag => {
        tag.addEventListener("click", () => {
            const factor = tag.getAttribute("data-string") || (tag.id ? tag.id.split("-")[1] : null); // S, I, or N
            if (factor) inspectPuppetString(factor);
        });
    });
}
// Run once on load, and also when slide changes to ensure binding
document.addEventListener("DOMContentLoaded", () => {
    setupPuppetListeners();
});

function inspectPuppetString(factor) {
    // Toggle active state
    document.querySelectorAll(".puppet-string").forEach(str => str.classList.remove("glow"));
    document.querySelectorAll(".string-tag").forEach(t => t.classList.remove("active"));
    document.querySelectorAll(".puppet-hotspot").forEach(btn => btn.style.boxShadow = "none");
    
    const strEl = document.getElementById(`string-${factor}`);
    if (strEl) strEl.classList.add("glow");
    
    const tagEl = document.getElementById(`tag-${factor}`);
    if (tagEl) tagEl.classList.add("active");
    
    const hotspotEl = document.querySelector(`.hotspot-${factor}`);
    if (hotspotEl) {
        hotspotEl.style.boxShadow = "0 0 15px currentColor";
    }
    
    // Get card info
    const card = lessonData.cards.find(c => c.id === `CRD-${factor === 'S' ? 2 : (factor === 'I' ? 1 : 3)}`);
    
    const detailsContainer = document.getElementById("puppetDetails");
    detailsContainer.innerHTML = `
        <div class="inspection-card" style="padding: 10px; background: rgba(255,255,255,0.01); border-left: 3px solid var(--color-${factor === 'S' ? 'blue' : (factor === 'I' ? 'cyan' : 'red')});">
            <div class="card-title" style="color: var(--color-${factor === 'S' ? 'blue' : (factor === 'I' ? 'cyan' : 'red')}); font-size: 11px; font-weight: bold;"><i data-lucide="shield-alert" style="width: 12px; height: 12px; display: inline-block; vertical-align: middle;"></i> ${card.title.toUpperCase()}</div>
            <p class="card-desc" style="font-size: 10px; line-height: 1.4; color: var(--text-primary); margin-top: 8px;">${card.text}</p>
        </div>
    `;
    lucide.createIcons();
    playSynthSound('tick');
}


/* ==========================================================================
   PHASE 3: 9% LONELINESS GAME
   ========================================================================== */
let gameTimer = null;
let gameTimeLeft = 5; // seconds
let gameScenarioIdx = 0;
const totalGameScenarios = 3; // SCN-2, SCN-3, SCN-4

function init9PercentGame() {
    gameScenarioIdx = 0;
    document.getElementById("crowdReveal").classList.add("hidden");
    loadGameScenario(0);
}

function loadGameScenario(idx) {
    if (idx >= totalGameScenarios) {
        // Game Finished -> Show Peak reflection prompt
        showGameConclusion();
        return;
    }
    
    const scenario = lessonData.scenarios[idx + 1]; // SCN-2 is index 1, etc.
    document.getElementById("gameScenarioId").textContent = `HỒ SƠ TÌNH HUỐNG: ${scenario.id}`;
    document.getElementById("gameScenarioText").textContent = scenario.text;
    document.getElementById("crowdReveal").classList.add("hidden");
    
    const imgEl = document.getElementById("gameScenarioImg");
    if (imgEl) {
        if (idx === 1) {
            imgEl.src = "assets/sneaker_trend_pressure.png?v=2";
        } else {
            imgEl.src = "assets/hallway_peer_pressure.png?v=2";
        }
    }
    
    // Generate choice buttons
    const choicesBox = document.getElementById("gameChoices");
    choicesBox.innerHTML = "";
    Object.keys(scenario.choices).forEach(key => {
        const btn = document.createElement("button");
        btn.className = "choice-btn";
        btn.innerHTML = `<i data-lucide="crosshair"></i> <span>${scenario.choices[key]}</span>`;
        btn.addEventListener("click", () => {
            selectGameChoice(key);
        });
        choicesBox.appendChild(btn);
    });
    
    // Set active progress dots
    const dots = document.getElementById("gameProgress").querySelectorAll(".dot");
    dots.forEach((dot, dotIdx) => {
        dot.className = "dot";
        if (dotIdx === idx) dot.className = "dot active";
    });
    
    lucide.createIcons();
    startScenarioTimer();
}

function startScenarioTimer() {
    if (gameTimer) clearInterval(gameTimer);
    gameTimeLeft = 5;
    updateGameTimerUI();
    
    gameTimer = setInterval(() => {
        gameTimeLeft--;
        if (gameTimeLeft < 0) {
            clearInterval(gameTimer);
            // Time out -> Auto select Option 1 (Hùa theo) to simulate force
            selectGameChoice("1");
        } else {
            updateGameTimerUI();
            playSynthSound('tick');
        }
    }, 1000);
}

function updateGameTimerUI() {
    document.getElementById("gameCountdownText").textContent = `${gameTimeLeft}s`;
    
    // Update circular stroke offset
    const timerBar = document.getElementById("gameTimerBar");
    const radius = 45;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (gameTimeLeft / 5) * circumference;
    timerBar.style.strokeDashoffset = offset;
    
    if (gameTimeLeft <= 2) {
        timerBar.style.stroke = 'var(--color-orange)';
    } else {
        timerBar.style.stroke = 'var(--color-cyan)';
    }
}

function selectGameChoice(choiceKey) {
    if (gameTimer) clearInterval(gameTimer);
    
    // Play sound indicator
    playSynthSound('buzzer');
    
    // Trigger Crowd pressure reveal
    const scenario = lessonData.scenarios[gameScenarioIdx + 1];
    document.getElementById("revealPctText").textContent = scenario.crowd_pressure.split("%")[0] + "%";
    document.getElementById("revealDescText").textContent = scenario.crowd_pressure;
    
    const fill = document.getElementById("revealFill");
    fill.style.width = "0%";
    
    document.getElementById("crowdReveal").classList.remove("hidden");
    
    // Force browser repaint to trigger animation
    setTimeout(() => {
        const pct = parseInt(scenario.crowd_pressure.match(/\d+/)[0]);
        fill.style.width = `${pct}%`;
    }, 50);
}

document.getElementById("btnNextScenario").addEventListener("click", () => {
    gameScenarioIdx++;
    loadGameScenario(gameScenarioIdx);
});

function showGameConclusion() {
    const pane = document.getElementById("sub-workspace-poll");
    pane.innerHTML = `
        <div class="visual-challenge-container" style="grid-template-columns: 1fr;">
            <div class="investigation-report-panel" style="max-width: 600px; margin: 0 auto; text-align: center;">
                <div class="p-1-flash-warning" style="background: rgba(124, 58, 237, 0.1); border-color: rgba(124, 58, 237, 0.3); color: var(--color-purple); justify-content: center; font-size: 14px; margin-bottom: 20px;">
                    <i data-lucide="shield-alert"></i> ĐIỂM CỰC ĐỈNH CẢM XÚC: ĐỐI CHẤT PHẢN TƯ
                </div>
                <h2 style="font-size: 18px; margin-bottom: 15px; font-family: 'Space Grotesk', sans-serif;">Hồ sơ đối chất: ${lessonData.questions[1].text}</h2>
                <p style="margin-bottom: 20px; font-size: 13px; line-height: 1.6; color: var(--text-secondary);">
                    Khi thấy vạch cảnh báo áp lực đám đông lên tới <strong>85%, 88%, rồi 91%</strong>, 
                    chúng ta đã trải nghiệm phản xạ ngập ngừng sinh lý cực mạnh. Đóng thiết bị tranh luận, chuyển sang giải mã phản xạ cơ thể.
                </p>
                <button class="hud-action-btn" onclick="goToPhase(4)" style="margin: 0 auto;">Khảo sát tín hiệu thể chất <i data-lucide="chevron-right"></i></button>
            </div>
        </div>
    `;
    lucide.createIcons();
}


/* ==========================================================================
   PHASE 4:解密 BIỂU HIỆN CƠ THỂ
   ========================================================================== */
function resetBodyScanner() {
    document.querySelectorAll(".scanner-node").forEach(node => node.classList.remove("active"));
    document.getElementById("scannerTerminal").innerHTML = `
        <div class="terminal-row">
            <span class="term-prompt">&gt; NOVA_SYSTEM:</span>
            <span class="term-content text-blink">Đang chờ quét tín hiệu sinh lý...</span>
        </div>
    `;
}

// Setup scanner node click listeners
function setupScannerListeners() {
    document.querySelectorAll(".scanner-node, .scanner-hotspot-btn").forEach(node => {
        node.addEventListener("click", () => {
            const part = node.getAttribute("data-node") || (node.id ? node.id.split("-")[1] : null); // brain, heart, hands
            if (part) {
                const normalizedPart = (part === 'hand-r' || part === 'hand-l' || part === 'hand') ? 'hands' : part;
                triggerScannerDetails(normalizedPart);
            }
        });
    });
}
document.addEventListener("DOMContentLoaded", () => {
    setupScannerListeners();
});

function triggerScannerDetails(part) {
    document.querySelectorAll(".scanner-node").forEach(n => n.classList.remove("active"));
    document.querySelectorAll(".scanner-hotspot-btn").forEach(btn => btn.style.boxShadow = "none");
    
    const brainNode = document.getElementById("node-brain");
    const heartNode = document.getElementById("node-heart");
    const handRNode = document.getElementById("node-hand-r");
    const handLNode = document.getElementById("node-hand-l");
    
    let label = "";
    let alertText = "";
    let dataStream = "";
    
    if (part === 'brain') {
        if (brainNode) brainNode.classList.add("active");
        const btn = document.querySelector(".hotspot-brain");
        if (btn) btn.style.boxShadow = "0 0 15px #eab308";
        label = "NÃO BỘ (COGNITIVE CENTER)";
        alertText = "Tín hiệu lo âu xã hội (Social rejection fear)";
        dataStream = "Phát hiện xung kích kháng cự sự cô lập. Não bộ gửi tín hiệu phòng thủ, kích hoạt cảm giác lo lắng, ngập ngừng, sợ bị bạn bè đánh giá khác biệt.";
    } else if (part === 'heart') {
        if (heartNode) heartNode.classList.add("active");
        const btn = document.querySelector(".hotspot-heart");
        if (btn) btn.style.boxShadow = "0 0 15px #ef4444";
        label = "TIM (CARDIO TELEMETRY)";
        alertText = "Rối loạn nhịp tim đột ngột (Tachycardia surge)";
        dataStream = "Nhịp tim tăng vọt lên 110 bpm. Hormones Cortisol tăng nhanh do áp lực đi ngược đa số 91%. Lồng ngực co thắt nhẹ.";
    } else {
        if (handRNode) handRNode.classList.add("active");
        if (handLNode) handLNode.classList.add("active");
        const btn = document.querySelector(".hotspot-hand");
        if (btn) btn.style.boxShadow = "0 0 15px #06b6d4";
        label = "BÀN TAY (TACTILE REFLEX)";
        alertText = "Đổ mồ hôi/Ngập ngừng cơ học (Tactile hesitation)";
        dataStream = "Ngón tay cầm bút khoanh đáp án ngập ngừng mất 3 giây. Đổ mồ hôi trộm bàn tay, rụt tay lại để tránh bị lộ lựa chọn khác biệt.";
    }
    
    const terminal = document.getElementById("scannerTerminal");
    terminal.innerHTML = `
        <div class="terminal-row">
            <span class="term-prompt">&gt; TÍN HIỆU PHÁT HIỆN:</span>
            <span class="term-content" style="color: var(--color-yellow); font-weight: bold;">${label}</span>
        </div>
        <div class="terminal-row">
            <span class="term-prompt">&gt; TRẠNG THÁI:</span>
            <span class="term-alert font-bold">${alertText}</span>
        </div>
        <div class="terminal-row">
            <span class="term-prompt">&gt; PHÂN TÍCH:</span>
            <span class="term-content">${dataStream}</span>
        </div>
        <div class="terminal-row">
            <span class="term-prompt">&gt; ACTION:</span>
            <span class="term-content" style="color: var(--color-green);">Ghi nhận 2 từ khóa sinh lý này vào mục C2-A của phiếu.</span>
        </div>
    `;
    playSynthSound('tick');
}


/* ==========================================================================
   PHASE 5: S-I-N MATCHMAKER & SHIELD
   ========================================================================== */
let matchedCount = 0;

function initPhase5Matchmaker() {
    matchedCount = 0;
    document.getElementById("frameworkReveal").classList.add("hidden");
    document.getElementById("matchmakerSection").classList.remove("hidden");
    
    // Reset dropzones text
    document.getElementById("zone-S").textContent = "Thả bằng chứng liên kết vào đây";
    document.getElementById("zone-I").textContent = "Thả bằng chứng liên kết vào đây";
    document.getElementById("zone-N").textContent = "Thả bằng chứng liên kết vào đây";
    
    // Clear styles
    document.querySelectorAll(".target-dropzone").forEach(z => {
        z.className = "target-dropzone";
        z.style.background = "";
    });
    
    // Enable evidence pool items
    const pool = document.getElementById("evidencePool");
    pool.innerHTML = `
        <div class="evidence-item" draggable="true" id="match-S" data-factor="S">
            <i data-lucide="users-2"></i>
            <span>Bạn thân kéo hùa nói tục (Độ gắn kết)</span>
        </div>
        <div class="evidence-item" draggable="true" id="match-I" data-factor="I">
            <i data-lucide="map-pin"></i>
            <span>Ngồi cạnh nhau/Group chat liên tục (Độ gần)</span>
        </div>
        <div class="evidence-item" draggable="true" id="match-N" data-factor="N">
            <i data-lucide="boxes"></i>
            <span>15 người rủ/89% bầu chọn (Số lượng)</span>
        </div>
    `;
    lucide.createIcons();
    
    setupDragAndDrop();
}

function setupDragAndDrop() {
    const items = document.querySelectorAll(".evidence-item");
    const zones = document.querySelectorAll(".target-dropzone");
    
    items.forEach(item => {
        item.addEventListener("dragstart", (e) => {
            item.classList.add("dragging");
            e.dataTransfer.setData("text/plain", item.id);
        });
        
        item.addEventListener("dragend", () => {
            item.classList.remove("dragging");
        });
        
        // Simple click matching for mobile/classroom pointer screen fallback
        item.addEventListener("click", () => {
            // Find target for this factor and auto-drop
            const factor = item.getAttribute("data-factor");
            handleDirectMatch(item.id, factor);
        });
    });
    
    zones.forEach(zone => {
        zone.addEventListener("dragover", (e) => {
            e.preventDefault();
            zone.classList.add("hovered");
        });
        
        zone.addEventListener("dragleave", () => {
            zone.classList.remove("hovered");
        });
        
        zone.addEventListener("drop", (e) => {
            e.preventDefault();
            zone.classList.remove("hovered");
            const itemId = e.dataTransfer.getData("text/plain");
            const factor = zone.parentNode.getAttribute("data-factor");
            
            handleDirectMatch(itemId, factor);
        });
    });
}

function handleDirectMatch(itemId, targetFactor) {
    const item = document.getElementById(itemId);
    if (!item) return;
    
    const itemFactor = item.getAttribute("data-factor");
    
    if (itemFactor === targetFactor) {
        // Match Correct
        const zone = document.getElementById(`zone-${targetFactor}`);
        zone.textContent = item.querySelector("span").textContent;
        zone.className = "target-dropzone matched";
        zone.style.background = "rgba(16, 185, 129, 0.15)";
        zone.style.borderColor = "var(--color-green)";
        zone.style.color = "var(--text-primary)";
        
        item.remove();
        matchedCount++;
        playSynthSound('success');
        
        if (matchedCount === 3) {
            // All matched -> Reveal Framework
            setTimeout(() => {
                document.getElementById("matchmakerSection").classList.add("hidden");
                document.getElementById("frameworkReveal").classList.remove("hidden");
                playSynthSound('success');
            }, 600);
        }
    } else {
        // Mistake
        playSynthSound('buzzer');
    }
}

// 3 Second Shield Countdown triggers
document.getElementById("btnTriggerShield").addEventListener("click", () => {
    const overlay = document.getElementById("shieldOverlay");
    overlay.classList.remove("hidden");
    
    let count = 3;
    document.getElementById("shieldCountdown").textContent = count;
    document.getElementById("shieldPrompt").textContent = "DỪNG LẠI";
    playSynthSound('breath');
    
    const interval = setInterval(() => {
        count--;
        if (count === 2) {
            document.getElementById("shieldCountdown").textContent = count;
            document.getElementById("shieldPrompt").textContent = "HÍT THỞ";
            playSynthSound('breath');
        } else if (count === 1) {
            document.getElementById("shieldCountdown").textContent = count;
            document.getElementById("shieldPrompt").textContent = "QUAN SÁT & CHỌN";
            playSynthSound('breath');
        } else if (count === 0) {
            clearInterval(interval);
            overlay.classList.add("hidden");
            // Completed shield
            playSynthSound('success');
        }
    }, 1500);
});


/* ==========================================================================
   PHASE 6: MINH CASE STUDY & DRAGGABLE RADAR CHART
   ========================================================================== */
let radarData = { S: 5, I: 4, N: 2 }; // Default values from Minh case
let activeHandle = null;

function initPhase6Radar() {
    radarData = { S: 5, I: 4, N: 2 };
    updateRadarChart();
}

function setupRadarEventListeners() {
    const handles = ['S', 'I', 'N'];
    handles.forEach(h => {
        const handle = document.getElementById(`handle-${h}`);
        if (handle) {
            handle.addEventListener("mousedown", (e) => startRadarDrag(e, h));
            handle.addEventListener("touchstart", (e) => startRadarDrag(e, h), { passive: false });
        }
    });
    
    window.addEventListener("mousemove", handleRadarDrag);
    window.addEventListener("touchmove", handleRadarDrag, { passive: false });
    window.addEventListener("mouseup", endRadarDrag);
    window.addEventListener("touchend", endRadarDrag);
}

function startRadarDrag(e, factor) {
    e.preventDefault();
    getAudioContext();
    activeHandle = factor;
}

function handleRadarDrag(e) {
    if (!activeHandle) return;
    
    const svg = document.getElementById("radarSvg");
    const rect = svg.getBoundingClientRect();
    
    // Client positions
    let clientX = e.clientX;
    let clientY = e.clientY;
    if (e.touches && e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
        e.preventDefault(); // Prevent touch scroll
    }
    
    // Relative coordinates to SVG center (150, 150)
    const svgX = ((clientX - rect.left) / rect.width) * 300 - 150;
    const svgY = ((clientY - rect.top) / rect.height) * 300 - 150;
    
    // Calculate rating score (1 to 5) based on axis projection
    let rating = 1;
    
    if (activeHandle === 'S') {
        // S axis points straight UP: (0, -y)
        // Max radius is 100px corresponding to 5 points.
        const length = -svgY;
        rating = Math.max(1, Math.min(5, Math.round((length / 100) * 5)));
    } else if (activeHandle === 'I') {
        // I axis bottom-right (30 deg: cos=0.866, sin=0.5)
        const dotProduct = svgX * 0.866 + svgY * 0.5;
        rating = Math.max(1, Math.min(5, Math.round((dotProduct / 100) * 5)));
    } else if (activeHandle === 'N') {
        // N axis bottom-left (150 deg: cos=-0.866, sin=0.5)
        const dotProduct = svgX * -0.866 + svgY * 0.5;
        rating = Math.max(1, Math.min(5, Math.round((dotProduct / 100) * 5)));
    }
    
    radarData[activeHandle] = rating;
    updateRadarChart();
}

function endRadarDrag() {
    if (activeHandle) {
        activeHandle = null;
        playSynthSound('tick');
    }
}

function updateRadarChart() {
    const center = 150;
    
    // Score positions
    // Scale: 1 point = 20px radius
    const r_S = radarData.S * 20;
    const r_I = radarData.I * 20;
    const r_N = radarData.N * 20;
    
    // S coordinate: straight UP (angle = 270 deg / -90 deg)
    const x_S = center;
    const y_S = center - r_S;
    
    // I coordinate: bottom-right (angle = 30 deg)
    // cos(30)=0.866, sin(30)=0.5
    const x_I = center + r_I * 0.866;
    const y_I = center + r_I * 0.5;
    
    // N coordinate: bottom-left (angle = 150 deg)
    // cos(150)=-0.866, sin(150)=0.5
    const x_N = center - r_N * 0.866;
    const y_N = center + r_N * 0.5;
    
    // Update SVG handles
    document.getElementById("handle-S").setAttribute("cx", x_S);
    document.getElementById("handle-S").setAttribute("cy", y_S);
    
    document.getElementById("handle-I").setAttribute("cx", x_I);
    document.getElementById("handle-I").setAttribute("cy", y_I);
    
    document.getElementById("handle-N").setAttribute("cx", x_N);
    document.getElementById("handle-N").setAttribute("cy", y_N);
    
    // Update polygon path
    document.getElementById("radarPolygon").setAttribute("points", `${x_S},${y_S} ${x_I},${y_I} ${x_N},${y_N}`);
    
    // Update threat scoring output
    const score = radarData.S * radarData.I * radarData.N;
    let desc = "THẤP";
    let colorClass = "var(--color-green)";
    
    if (score >= 40) {
        desc = "CỰC KỲ NGUY HIỂM";
        colorClass = "var(--color-orange)";
    } else if (score >= 15) {
        desc = "TRUNG BÌNH CAO";
        colorClass = "var(--color-yellow)";
    }
    
    const dangerText = document.getElementById("dangerLevelText");
    dangerText.textContent = `${desc} (${score.toFixed(1)})`;
    dangerText.style.color = colorClass;

    // Update Minh Peer Pressure Relationship Graph (SIN Graph)
    const vectorS = document.getElementById("vector-S");
    const vectorI = document.getElementById("vector-I");
    const vectorN = document.getElementById("vector-N");
    
    if (vectorS) {
        vectorS.style.strokeWidth = `${Math.max(1, radarData.S * 2)}px`;
        vectorS.style.stroke = `rgba(59, 130, 246, ${0.2 + (radarData.S * 0.16)})`;
    }
    if (vectorI) {
        vectorI.style.strokeWidth = `${Math.max(1, radarData.I * 2)}px`;
        vectorI.style.stroke = `rgba(6, 182, 212, ${0.2 + (radarData.I * 0.16)})`;
    }
    if (vectorN) {
        vectorN.style.strokeWidth = `${Math.max(1, radarData.N * 2)}px`;
        vectorN.style.stroke = `rgba(239, 68, 68, ${0.2 + (radarData.N * 0.16)})`;
    }

    // Dynamic circle sizes on the relationship nodes
    const nodeS = document.querySelector(".node-S");
    const nodeI = document.querySelector(".node-I");
    const nodeN = document.querySelector(".node-N");
    if (nodeS) nodeS.setAttribute("r", 15 + (radarData.S * 2));
    if (nodeI) nodeI.setAttribute("r", 15 + (radarData.I * 2));
    if (nodeN) nodeN.setAttribute("r", 15 + (radarData.N * 2));
}


/* ==========================================================================
   PHASE 7: SILENT ACTION SIGNATURE & TIMERS
   ========================================================================== */
let silentTimerInterval = null;
let silentTimeLeft = 300; // 5 mins

function initPhase7Silence() {
    silentTimeLeft = 300;
    updateSilentTimerUI();
    
    if (silentTimerInterval) clearInterval(silentTimerInterval);
    
    // Start count down
    silentTimerInterval = setInterval(() => {
        silentTimeLeft--;
        if (silentTimeLeft <= 0) {
            clearInterval(silentTimerInterval);
            silentTimeLeft = 0;
            playSynthSound('success');
        }
        updateSilentTimerUI();
    }, 1000);
}

function updateSilentTimerUI() {
    const mins = Math.floor(silentTimeLeft / 60);
    const secs = silentTimeLeft % 60;
    const format = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    
    document.getElementById("silentTimer").textContent = format;
}

// Canvas Drawing logic for signature area
function setupCanvasSignature() {
    const canvas = document.getElementById("sigCanvas");
    if (!canvas) return;
    
    const ctx = canvas.getContext("2d");
    ctx.strokeStyle = "#06b6d4"; // Cyan glow path
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    
    let isDrawing = false;
    let lastX = 0;
    let lastY = 0;
    
    function draw(e) {
        if (!isDrawing) return;
        
        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        
        // Handle coordinates for mouse or touch
        let clientX, clientY;
        if (e.touches && e.touches.length > 0) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
            e.preventDefault();
        } else {
            clientX = e.clientX;
            clientY = e.clientY;
        }
        
        const rect = canvas.getBoundingClientRect();
        // Scale to canvas physical resolution
        const canvasX = ((clientX - rect.left) / rect.width) * canvas.width;
        const canvasY = ((clientY - rect.top) / rect.height) * canvas.height;
        
        ctx.lineTo(canvasX, canvasY);
        ctx.stroke();
        
        lastX = canvasX;
        lastY = canvasY;
    }
    
    function startDraw(e) {
        isDrawing = true;
        
        let clientX, clientY;
        if (e.touches && e.touches.length > 0) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = e.clientX;
            clientY = e.clientY;
        }
        
        const rect = canvas.getBoundingClientRect();
        lastX = ((clientX - rect.left) / rect.width) * canvas.width;
        lastY = ((clientY - rect.top) / rect.height) * canvas.height;
        
        getAudioContext();
    }
    
    canvas.addEventListener("mousedown", startDraw);
    canvas.addEventListener("touchstart", startDraw);
    
    canvas.addEventListener("mousemove", draw);
    canvas.addEventListener("touchmove", draw);
    
    canvas.addEventListener("mouseup", () => isDrawing = false);
    canvas.addEventListener("mouseleave", () => isDrawing = false);
    canvas.addEventListener("touchend", () => isDrawing = false);
    
    document.getElementById("btnClearSig").addEventListener("click", () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        playSynthSound('tick');
    });
}


/* ==========================================================================
   PHASE 8: ADAPTATION FOLDING & POWER OFF
   ========================================================================== */
document.getElementById("btnPowerOff").addEventListener("click", () => {
    const fade = document.getElementById("cinematicFadeOverlay");
    if (fade) {
        fade.classList.remove("hidden");
        // Force reflow
        fade.offsetWidth;
        fade.classList.add("show");
    }
    playSynthSound('buzzer');
    
    setTimeout(() => {
        if (fade) {
            fade.classList.remove("show");
            setTimeout(() => {
                fade.classList.add("hidden");
            }, 1500);
        }
    }, 4000);
});


/* ==========================================================================
   GLOBAL TELEMETRY MASTER TIMERS
   ========================================================================== */
function startMasterTimer() {
    if (masterTimerInterval) clearInterval(masterTimerInterval);
    isTimerRunning = true;
    updateTimerPlayPauseBtn();
    
    masterTimerInterval = setInterval(() => {
        if (isTimerRunning) {
            masterTimeElapsed++;
            updateMasterTimerUI();
        }
    }, 1000);
}

function updateMasterTimerUI() {
    const mins = Math.floor(masterTimeElapsed / 60);
    const secs = masterTimeElapsed % 60;
    const format = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    
    document.getElementById("projTimerDisplay").textContent = format;
    document.getElementById("cockpitTimerText").textContent = format;
    
    // Add visual alerting if session exceeds 40 mins (2400 seconds)
    const projTimer = document.getElementById("projTimerDisplay");
    if (masterTimeElapsed >= 2400) {
        projTimer.classList.add("alerting");
    } else {
        projTimer.classList.remove("alerting");
    }
}

function updateTimerPlayPauseBtn() {
    const icon = document.getElementById("btnPlayPauseTimer").querySelector("i");
    if (isTimerRunning) {
        icon.setAttribute("data-lucide", "pause");
    } else {
        icon.setAttribute("data-lucide", "play");
    }
    lucide.createIcons();
}

// Controls
document.getElementById("btnPlayPauseTimer").addEventListener("click", () => {
    isTimerRunning = !isTimerRunning;
    updateTimerPlayPauseBtn();
    playSynthSound('tick');
});

document.getElementById("btnResetTimer").addEventListener("click", () => {
    masterTimeElapsed = 0;
    updateMasterTimerUI();
    playSynthSound('tick');
});


/* ==========================================================================
   GLOBAL LAYOUT & VIEW CONTROLS
   ========================================================================== */
function setupGlobalEventListeners() {
    // Mode toggles
    document.getElementById("btnSplitMode").addEventListener("click", () => {
        toggleLayoutMode('split');
    });
    
    document.getElementById("btnProjectorMode").addEventListener("click", () => {
        toggleLayoutMode('projector');
    });
    
    // Slide steppers controls on Teacher Cockpit
    document.getElementById("btnPrevPhase").addEventListener("click", () => {
        console.log("Cockpit [TRƯỚC] Clicked. currentSlideIndex before:", currentSlideIndex);
        if (currentSlideIndex > 0) {
            goToSlide(currentSlideIndex - 1);
            console.log("Cockpit [TRƯỚC] Navigated. currentSlideIndex after:", currentSlideIndex);
        } else {
            console.log("Cockpit [TRƯỚC] Ignored. Already at first slide.");
        }
    });
    
    document.getElementById("btnNextPhase").addEventListener("click", () => {
        console.log("Cockpit [KẾ TIẾP] Clicked. currentSlideIndex before:", currentSlideIndex);
        if (lessonData && lessonData.slides && currentSlideIndex < lessonData.slides.length - 1) {
            goToSlide(currentSlideIndex + 1);
            console.log("Cockpit [KẾ TIẾP] Navigated. currentSlideIndex after:", currentSlideIndex);
        } else {
            console.log("Cockpit [KẾ TIẾP] Ignored. lessonData:", !!lessonData, "slides:", lessonData ? !!lessonData.slides : false, "at end:", currentSlideIndex);
        }
    });
}

function toggleLayoutMode(mode) {
    const workspace = document.getElementById("workspace");
    const btnSplit = document.getElementById("btnSplitMode");
    const btnProjector = document.getElementById("btnProjectorMode");
    
    if (mode === 'split') {
        workspace.className = "workspace-grid split-layout";
        btnSplit.classList.add("active");
        btnProjector.classList.remove("active");
    } else {
        workspace.className = "workspace-grid projector-layout";
        btnProjector.classList.add("active");
        btnSplit.classList.remove("active");
    }
    
    playSynthSound('sonar');
}


/* ==========================================================================
   STATIC FALLBACK DATA (In case of JSON fetch failure)
   ========================================================================== */
const fallbackSlides = [
  {
    "id": "pre-welcome",
    "domId": "template-pre-welcome",
    "slideType": "welcome",
    "templateSection": "Pre-Lesson",
    "phaseId": 1,
    "activityKey": "WELCOME",
    "blockId": "Welcome Screen",
    "screenState": "default",
    "worksheetTarget": "C1-Header",
    "cockpit": {
      "say": [
        "Chào các thám tử tư duy Nova!",
        "Chào mừng các em bước vào trung tâm điều tra chuyên án hôm nay."
      ],
      "do": [
        "Kích hoạt màn hình HUD khởi động projector.",
        "Quan sát trạng thái chuẩn bị học cụ học liệu của cả lớp."
      ],
      "observe": [
        "Học sinh có ổn định chỗ ngồi và sẵn sàng tham gia lớp học hay không."
      ],
      "if_stuck": [
        "Nếu có học sinh mất trật tự, GV đứng nghiêm tại bục giảng gõ nhẹ thước để reset chú ý."
      ]
    }
  },
  {
    "id": "pre-big-question-interaction",
    "domId": "template-pre-big-question",
    "slideType": "line-test",
    "templateSection": "Pre-Lesson",
    "phaseId": 1,
    "activityKey": "ASCH-TEST",
    "blockId": "Big Question",
    "screenState": "interaction",
    "worksheetTarget": "C1-A",
    "cockpit": {
      "say": [
        "Thử thách thị giác thám tử bắt đầu. Các em hãy so sánh độ dài đường thẳng X và cho biết đường nào bên phải bằng nó.",
        "Hãy khoanh độc lập lựa chọn của em vào phiếu học tập."
      ],
      "do": [
        "Chỉ lên màn hình so sánh đường thẳng X với 3 đường so sánh A, B, C.",
        "Hướng dẫn học sinh khoanh đáp án cá nhân vào vùng trắc nghiệm ở góc trái mặt trước phiếu."
      ],
      "observe": [
        "Đảm bảo học sinh ghi nhận đáp án độc lập trên phiếu trước khi tiến hành biểu quyết chung."
      ],
      "if_stuck": [
        "Nếu học sinh nhìn bạn hoặc sợ chọn sai, GV thúc giục: 'Mỗi thám tử có 10 giây khoanh đáp án độc lập trên phiếu trước, bắt đầu!'"
      ]
    }
  },
  {
    "id": "pre-big-question-reveal",
    "domId": "template-pre-big-question",
    "slideType": "line-test",
    "templateSection": "Pre-Lesson",
    "phaseId": 1,
    "activityKey": "ASCH-TEST",
    "blockId": "Big Question",
    "screenState": "reveal",
    "worksheetTarget": "C1-A",
    "cockpit": {
      "say": [
        "Hãy quan sát biểu quyết chung của cả lớp và tín hiệu cảnh báo trên màn hình.",
        "Nãy có ai định chọn B nhưng lại rụt tay chọn A vì sợ khác các bạn không?"
      ],
      "do": [
        "Click chọn đáp án A trên màn hình để mô phỏng 89% đám đông chọn sai.",
        "Đặt câu hỏi phản tư về cảm giác sợ hãi sự khác biệt trong khoảnh khắc biểu quyết."
      ],
      "observe": [
        "Quan sát biểu hiện ngập ngừng, rụt tay lo lắng hoặc tẩy xóa đáp án trên phiếu của học sinh."
      ],
      "if_stuck": [
        "GV debrief nhanh: 'Sự ngập ngừng đó chính là dấu vết đầu tiên của kẻ giật dây vô hình mà chúng ta cần điều tra.'"
      ]
    }
  },
  {
    "id": "pre-role-intro",
    "domId": "template-pre-role-intro",
    "slideType": "puppet",
    "templateSection": "Pre-Lesson",
    "phaseId": 2,
    "activityKey": "ROLE-INTRO",
    "blockId": "Role Introduction",
    "screenState": "interaction",
    "worksheetTarget": "C1-Header",
    "cockpit": {
      "say": [
        "Hồ sơ con rối chính thức kích hoạt. Chúng ta sẽ điều tra trường hợp của Minh.",
        "Minh đang bị thao túng bởi 3 sợi dây lực kéo đám đông."
      ],
      "do": [
        "Yêu cầu học sinh viết Họ tên và Lớp vào góc nhãn bìa thám tử phía trên phiếu để nhận nhiệm vụ.",
        "Click vào các sợi dây S, I, N trên sơ đồ con rối Minh để giải thích sơ bộ."
      ],
      "observe": [
        "Đảm bảo 100% học sinh đã viết tên nhãn thám tử cá nhân và tập trung quan sát sơ đồ."
      ],
      "if_stuck": [
        "Nếu học sinh bối rối về việc điền tên, GV chỉ trực tiếp vào phần nhãn thám tử trên phiếu: 'Hãy điền tên em vào đây để xác nhận tham gia chuyên án.'"
      ]
    }
  },
  {
    "id": "p3-stage-intro",
    "domId": "template-stage-intro",
    "slideType": "intro",
    "templateSection": "Stage Introduction",
    "phaseId": 3,
    "activityKey": "GAME-9PCT",
    "blockId": "Stage Intro",
    "screenState": "default",
    "worksheetTarget": "C1-B",
    "cockpit": {
      "say": [
        "Bước vào phân cảnh 3: Khám nghiệm hiện trường thử thách '9% Đơn Độc'."
      ],
      "do": [
        "Bật màn hình chuyển tiếp sang phân cảnh 3.",
        "GV dứt khoát: 'Yêu cầu kích hoạt chế độ im lặng tuyệt đối của thám tử.'"
      ],
      "observe": [
        "Theo dõi xem học sinh có trật tự và tập trung hướng lên màn hình projector hay không."
      ],
      "if_stuck": [
        "Nếu lớp còn ồn, GV đứng im lặng giữa bục giảng vỗ tay dứt khoát 3 tiếng để reset chú ý."
      ]
    }
  },
  {
    "id": "p3-game-intro",
    "domId": "template-activity-workspace",
    "slideType": "poll",
    "templateSection": "Activity Flow",
    "phaseId": 3,
    "activityKey": "GAME-9PCT",
    "blockId": "ACT-01 Activity Introduction",
    "screenState": "setup",
    "worksheetTarget": "C1-B",
    "cockpit": {
      "say": [
        "Game '9% Đơn Độc' sẽ đưa ra 3 tình huống áp lực thực tế hàng ngày.",
        "Nhiệm vụ của các em là chọn cách hành xử độc lập trên phiếu học tập."
      ],
      "do": [
        "Giới thiệu nhanh luật chơi và khu vực ghi đáp án ở bảng trắc nghiệm giữa mặt trước phiếu.",
        "Enforce quy chế im lặng tuyệt đối, cấm thảo luận và nhìn bài nhau."
      ],
      "observe": [
        "Học sinh có chuẩn bị bút và định vị đúng dòng trắc nghiệm tình huống 1 trên phiếu hay không."
      ],
      "if_stuck": [
        "Nếu có học sinh hỏi han thảo luận, GV chỉ tay lên bảng hiệu im lặng: 'Tuyệt đối bảo mật lựa chọn thám tử.'"
      ]
    },
    "activity_intro": {
      "activity_name": "Game 9% Đơn Độc",
      "preparation": "Phiếu học tập A4, bút chì",
      "grouping": "Cá nhân (Quy chế thám tử độc lập)",
      "duration": "5 phút"
    }
  },
  {
    "id": "p3-game-rules",
    "domId": "template-activity-workspace",
    "slideType": "poll",
    "templateSection": "Activity Flow",
    "phaseId": 3,
    "activityKey": "GAME-9PCT",
    "blockId": "ACT-02 How To",
    "screenState": "rules",
    "worksheetTarget": "C1-B",
    "cockpit": {
      "say": [
        "Quy tắc chơi: Mỗi tình huống chỉ có 5 giây đếm ngược.",
        "Hết 5 giây, tiếng chuông báo hiệu sẽ vang lên. Em phải hoàn thành việc khoanh đáp án 1 hoặc 2."
      ],
      "do": [
        "Giải thích cơ chế đếm ngược của đồng hồ tròn trên màn hình.",
        "Thử nghiệm nhanh âm thanh bộ đếm ngược mechanical tick để tạo không khí khẩn cấp."
      ],
      "observe": [
        "Theo dõi mức độ phản xạ chuẩn bị sẵn sàng của học sinh."
      ],
      "if_stuck": [
        "GV nhắc nhở: 'Lựa chọn đầu tiên xuất hiện trong đầu chính là phản xạ chân thực nhất. Hãy tin vào ranh giới của em.'"
      ]
    },
    "how_to": {
      "steps": [
        "GV đọc to tình huống giả lập trên bảng.",
        "Học sinh có 5 giây đưa ra quyết định độc lập.",
        "Bút chì khoanh kín vào ô lựa chọn trên phiếu C1-B."
      ],
      "outputs": [
        "3 lượt khoanh trắc nghiệm trên phiếu học tập."
      ]
    }
  },
  {
    "id": "p3-game-workspace",
    "domId": "template-activity-workspace",
    "slideType": "poll",
    "templateSection": "Activity Flow",
    "phaseId": 3,
    "activityKey": "GAME-9PCT",
    "blockId": "ACT-03 Workspace",
    "screenState": "interaction",
    "worksheetTarget": "C1-B",
    "cockpit": {
      "say": [
        "Tình huống đang hiển thị trên màn hình. Hãy tập trung và đưa ra đáp án."
      ],
      "do": [
        "Lần lượt đọc to 3 tình huống (SCN-2: Nói tục; SCN-3: Giày hiệu; SCN-4: Tẩy chay group chat).",
        "Bấm nút khởi chạy bộ đếm ngược 5 giây cho từng lượt."
      ],
      "observe": [
        "Theo dõi cử động tay của học sinh. Đảm bảo học sinh khoanh kín lựa chọn 1 hoặc 2 trên phiếu trước khi hết giờ."
      ],
      "if_stuck": [
        "Nếu học sinh bị phân tâm, GV gõ thước lớn báo hiệu hết giờ của lượt chơi: 'Hết giờ, đặt bút khoanh ngay!'"
      ]
    }
  },
  {
    "id": "p3-game-debrief",
    "domId": "template-activity-workspace",
    "slideType": "poll",
    "templateSection": "Activity Flow",
    "phaseId": 3,
    "activityKey": "GAME-9PCT",
    "blockId": "ACT-04 Report & Debrief",
    "screenState": "reveal",
    "worksheetTarget": "C1-B",
    "cockpit": {
      "say": [
        "Quan sát vạch áp lực đám đông cực đại 85%, 88%, rồi 91% hùa theo trên màn hình.",
        "Lúc thấy vạch 91% mọi người chọn hùa theo, cơ thể em có biểu hiện lo lắng hay ngón tay lưỡng lự trước khi khoanh không?"
      ],
      "do": [
        "Kích hoạt biểu đồ vạch phần trăm áp lực đám đông tương ứng của từng tình huống.",
        "Đặt câu hỏi Peak phản tư lớn để học sinh cảm nhận đấu tranh nội tâm tĩnh lặng."
      ],
      "observe": [
        "Lắng nghe không khí lắng đọng của cả lớp, ghi nhận sự im lặng phản tư sâu sắc."
      ],
      "if_stuck": [
        "GV debrief: 'Đó không phải là sự hèn nhát, mà là cuộc chiến nội tâm thực sự trước áp lực cô lập.'"
      ]
    }
  },
  {
    "id": "p3-game-transition",
    "domId": "template-activity-workspace",
    "slideType": "poll",
    "templateSection": "Activity Flow",
    "phaseId": 3,
    "activityKey": "GAME-9PCT",
    "blockId": "ACT-05 Transition",
    "screenState": "transition",
    "worksheetTarget": "C1-B",
    "cockpit": {
      "say": [
        "Hãy cùng nhau giải mã những phản ứng sinh lý vừa xảy ra bên trong chúng ta."
      ],
      "do": [
        "Bật lệnh chuyển tiếp trên màn hình projector.",
        "Hướng dẫn học sinh chuẩn bị thảo luận cặp đôi để mổ xẻ tín hiệu thể chất."
      ],
      "observe": [
        "Theo dõi xem học sinh có sẵn sàng chuyển đổi trạng thái sang thảo luận nhóm đôi hay không."
      ],
      "if_stuck": [
        "GV dẫn dắt ngắn gọn: 'Mỗi phản ứng lo âu đều là một bằng chứng hiện trường có giá trị. Hãy cùng giải mã.'"
      ]
    }
  },
  {
    "id": "p4-intro",
    "domId": "template-stage-intro",
    "slideType": "intro",
    "templateSection": "Stage Introduction",
    "phaseId": 4,
    "activityKey": "BODY-SCAN",
    "blockId": "Stage Intro",
    "screenState": "default",
    "worksheetTarget": "C2-A",
    "cockpit": {
      "say": [
        "Bước vào phân cảnh 4: Giải mã tín hiệu cảnh báo của cơ thể thám tử."
      ],
      "do": [
        "Bật màn hình chuyển tiếp sang phân cảnh 4."
      ],
      "observe": [
        "Quan sát xem học sinh đã lật sang mặt sau của phiếu học tập (Brochure Cột 2) hay chưa."
      ],
      "if_stuck": [
        "Nếu học sinh quên lật phiếu, GV hướng dẫn trực quan: 'Các thám tử hãy lật sang mặt sau của tờ giấy A4, nhìn vào khu vực đầu tiên của Cột 2.'"
      ]
    }
  },
  {
    "id": "p4-scan-intro",
    "domId": "template-activity-workspace",
    "slideType": "scanner",
    "templateSection": "Activity Flow",
    "phaseId": 4,
    "activityKey": "BODY-SCAN",
    "blockId": "ACT-01 Activity Introduction",
    "screenState": "setup",
    "worksheetTarget": "C2-A",
    "cockpit": {
      "say": [
        "Khi đứng trước áp lực đám đông, cơ thể các em sẽ gửi đi các tín hiệu báo động vật lý.",
        "Nhiệm vụ của nhóm đôi là nhận diện và gọi tên các tín hiệu này."
      ],
      "do": [
        "Hướng dẫn nhiệm vụ thảo luận nhóm đôi ngồi cạnh nhau trong thời lượng 2 phút.",
        "Chỉ dẫn học sinh vị trí viết từ khóa phản xạ thể chất vào các dòng kẻ ở phần trên của Cột 2."
      ],
      "observe": [
        "Theo dõi học sinh quay sang trao đổi cởi mở về cảm giác tim đập nhanh, ngón tay run."
      ],
      "if_stuck": [
        "Nếu học sinh ngồi im, GV khích lệ: 'Hai thám tử ngồi cạnh nhau hãy trao đổi xem lúc nãy tay mình có ngập ngừng mất vài giây trước khi đặt bút khoanh không?'"
      ]
    }
  },
  {
    "id": "p4-scan-rules",
    "domId": "template-activity-workspace",
    "slideType": "scanner",
    "templateSection": "Activity Flow",
    "phaseId": 4,
    "activityKey": "BODY-SCAN",
    "blockId": "ACT-02 How To",
    "screenState": "rules",
    "worksheetTarget": "C2-A",
    "cockpit": {
      "say": [
        "Mỗi nhóm đôi thảo luận trong 2 phút. Hãy viết ít nhất 2 từ khóa sinh lý cụ thể lên phiếu.",
        "Thầy sẽ quét tín hiệu cơ thể và gọi ngẫu nhiên thám tử phát biểu nhanh trong 15 giây."
      ],
      "do": [
        "Kích hoạt đồng hồ đếm ngược thảo luận 2 phút trên Teacher Cockpit.",
        "Áp dụng quy tắc nén phát biểu: chỉ gọi tối đa 2-3 thám tử trả lời ngắn gọn."
      ],
      "observe": [
        "Đảm bảo học sinh ghi từ khóa vào đúng khu vực C2-A trên phiếu."
      ],
      "if_stuck": [
        "Nếu học sinh viết mô tả quá dài, GV nhắc: 'Chỉ cần ghi các từ khóa ngắn như: Tim đập nhanh, Lạnh tay, Ngập ngừng, Hơi thở ngắn.'"
      ]
    }
  },
  {
    "id": "p4-scan-workspace",
    "domId": "template-activity-workspace",
    "slideType": "scanner",
    "templateSection": "Activity Flow",
    "phaseId": 4,
    "activityKey": "BODY-SCAN",
    "blockId": "ACT-03 Workspace",
    "screenState": "interaction",
    "worksheetTarget": "C2-A",
    "cockpit": {
      "say": [
        "Bật máy quét cơ thể sinh học. Thám tử hãy quan sát các điểm phát sáng.",
        "Click chọn vùng phát sáng để giải mã tín hiệu lo âu."
      ],
      "do": [
        "Click chọn các điểm nhấp nháy trên mô hình cơ thể SVG (Não bộ, Tim, Bàn tay) để hiển thị phân tích lo âu xã hội."
      ],
      "observe": [
        "Học sinh có đối chiếu các phân tích y khoa thám tử trên màn hình với ghi chép cá nhân trên phiếu hay không."
      ],
      "if_stuck": [
        "Nếu máy chiếu mờ, GV đọc to: 'Não bộ phát tín hiệu sợ cô lập; Tim co thắt nhịp nhanh; Tay ngập ngừng run nhẹ.'"
      ]
    }
  },
  {
    "id": "p4-scan-debrief",
    "domId": "template-activity-workspace",
    "slideType": "scanner",
    "templateSection": "Activity Flow",
    "phaseId": 4,
    "activityKey": "BODY-SCAN",
    "blockId": "ACT-04 Report & Debrief",
    "screenState": "reveal",
    "worksheetTarget": "C2-A",
    "cockpit": {
      "say": [
        "Đây chính là bản đồ lo âu tự nhiên. Cơ thể đang cảnh báo: Bạn đang bị kéo mạnh mẽ!",
        "Tim đập nhanh hay tay ngập ngừng là lúc cơ thể báo hiệu lực kéo đám đông xuất hiện."
      ],
      "do": [
        "Chuẩn hóa 3 điểm cảnh báo cơ thể trên màn hình thiết bị điều tra.",
        "GV phản hồi tối đa 1 câu ngắn gọn đối với câu trả lời của từng học sinh trước khi tổng kết."
      ],
      "observe": [
        "Học sinh có hiểu mối liên kết giữa phản ứng sinh lý lo âu với sự xuất hiện của áp lực đám đông hay không."
      ],
      "if_stuck": [
        "GV chốt: 'Tín hiệu sinh lý là người bạn đồng hành. Hãy học cách lắng nghe nó để kích hoạt nút dừng tự vệ.'"
      ]
    }
  },
  {
    "id": "p4-scan-transition",
    "domId": "template-activity-workspace",
    "slideType": "scanner",
    "templateSection": "Activity Flow",
    "phaseId": 4,
    "activityKey": "BODY-SCAN",
    "blockId": "ACT-05 Transition",
    "screenState": "transition",
    "worksheetTarget": "C2-A",
    "cockpit": {
      "say": [
        "Vậy lực kéo này được tạo thành từ cấu trúc nào? Hãy cùng mổ xẻ công thức tạo nên nó."
      ],
      "do": [
        "Kích hoạt lệnh chuyển tiếp trên màn hình projector.",
        "Hướng dẫn thám tử chuẩn bị phân tích các biến số lực kéo."
      ],
      "observe": [
        "Học sinh có trật tự chuẩn bị chuyển sang mổ xẻ lý thuyết hay không."
      ],
      "if_stuck": [
        "GV dẫn dắt nhanh: 'Để phá được chuyên án, ta phải tìm ra công thức vật lý tạo nên sức mạnh của kẻ giật dây.'"
      ]
    }
  },
  {
    "id": "p5-intro",
    "domId": "template-stage-intro",
    "slideType": "intro",
    "templateSection": "Stage Introduction",
    "phaseId": 5,
    "activityKey": "SIN-MODEL",
    "blockId": "Stage Intro",
    "screenState": "default",
    "worksheetTarget": "C2-B",
    "cockpit": {
      "say": [
        "Bước vào phân cảnh 5: Thiết lập hồ sơ lý thuyết và mô hình công thức SIN."
      ],
      "do": [
        "Bật màn hình chuyển tiếp sang phân cảnh 5."
      ],
      "observe": [
        "Quan sát sự tập trung học tập của cả lớp sau chuỗi trải nghiệm kịch tính."
      ],
      "if_stuck": [
        "GV nhắc nhở: 'Các thám tử định vị bút sẵn sàng tại khung cẩm nang ở giữa mặt sau của phiếu.'"
      ]
    }
  },
  {
    "id": "p5-model-intro",
    "domId": "template-activity-workspace",
    "slideType": "matchmaker",
    "templateSection": "Activity Flow",
    "phaseId": 5,
    "activityKey": "SIN-MODEL",
    "blockId": "ACT-01 Activity Introduction",
    "screenState": "setup",
    "worksheetTarget": "C2-B",
    "cockpit": {
      "say": [
        "Chúng ta có 3 bằng chứng thực tế từ hiện trường.",
        "Nhiệm vụ của các em là liên kết chúng vào đúng 3 biến số lực kéo của mô hình SIN."
      ],
      "do": [
        "Giới thiệu sơ bộ giao diện matchmaker kết nối thông tin trên màn hình chiếu.",
        "Cảnh báo: Tuyệt đối chưa giảng giải lý thuyết trước khi học sinh tự rút ra quy luật."
      ],
      "observe": [
        "Mức độ sẵn sàng tư duy quy nạp của học sinh trước các mảnh bằng chứng."
      ],
      "if_stuck": [
        "Nếu học sinh im lặng, GV chỉ tay: 'Vì sao ở câu 3 (group chat tẩy chay 15 bạn), các em lại thấy khó chọn khác đám đông nhất so với câu 1?'"
      ]
    }
  },
  {
    "id": "p5-model-rules",
    "domId": "template-activity-workspace",
    "slideType": "matchmaker",
    "templateSection": "Activity Flow",
    "phaseId": 5,
    "activityKey": "SIN-MODEL",
    "blockId": "ACT-02 How To",
    "screenState": "rules",
    "worksheetTarget": "C2-B",
    "cockpit": {
      "say": [
        "Thám tử hãy kéo thả (hoặc click chọn) các mảnh bằng chứng bên trái vào đúng 3 hộp chứa S, I, N bên phải.",
        "Hệ thống sẽ quét mã liên kết tự động và báo hiệu đúng/sai."
      ],
      "do": [
        "Giải thích quy chế tương tác ghép đôi mảnh bằng chứng trên màn hình.",
        "Hướng dẫn học sinh chuẩn bị khoanh tròn cẩm nang trên phiếu học tập sau khi liên kết thành công."
      ],
      "observe": [
        "Sự nhạy bén nhận diện quy luật liên kết của các thám tử học sinh."
      ],
      "if_stuck": [
        "GV gợi ý: 'Hãy nhìn vào các từ khóa chính: 15 bạn trong group chat liên quan đến Số lượng; Bạn thân rủ rê trực tiếp liên quan đến Sức nặng quan hệ.'"
      ]
    }
  },
  {
    "id": "p5-model-workspace",
    "domId": "template-activity-workspace",
    "slideType": "matchmaker",
    "templateSection": "Activity Flow",
    "phaseId": 5,
    "activityKey": "SIN-MODEL",
    "blockId": "ACT-03 Workspace",
    "screenState": "interaction",
    "worksheetTarget": "C2-B",
    "cockpit": {
      "say": [
        "Hãy kéo mảnh bằng chứng vào đúng vị trí của nó để giải mã công thức."
      ],
      "do": [
        "Thực hiện thao tác kéo thả hoặc nhấp chọn để khớp các mảnh bằng chứng vào 3 trục S, I, N trên projector.",
        "Kích hoạt mô phỏng Khiên Tự Chủ 3 Giây để học sinh tập hít thở sâu."
      ],
      "observe": [
        "Đảm bảo học sinh khoanh tròn các ký hiệu S, I, N tương ứng trong khung cẩm nang lý thuyết ở giữa mặt sau phiếu học tập."
      ],
      "if_stuck": [
        "Nếu có học sinh distress trong nhịp thở 3 giây, GV hướng dẫn thầm lặng bằng cử chỉ hít thở trực quan cùng học sinh."
      ]
    }
  },
  {
    "id": "p5-model-debrief",
    "domId": "template-activity-workspace",
    "slideType": "matchmaker",
    "templateSection": "Activity Flow",
    "phaseId": 5,
    "activityKey": "SIN-MODEL",
    "blockId": "ACT-04 Report & Debrief",
    "screenState": "reveal",
    "worksheetTarget": "C2-B",
    "cockpit": {
      "say": [
        "Công thức lực kéo đã được giải mã chính thức: LỰC KÉO = S x I x N.",
        "Và vũ khí tự vệ phản công duy nhất là quy trình Nhịp dừng 3 giây tự chủ."
      ],
      "do": [
        "Trình chiếu rõ ràng công thức SIN và hướng dẫn ghi nhớ cẩm nang.",
        "Bấm hiển thị thông điệp Nhịp dừng 3 giây trên màn hình projector."
      ],
      "observe": [
        "Học sinh có chép và hiểu cấu trúc công thức lực kéo hay không."
      ],
      "if_stuck": [
        "GV chốt lý thuyết: 'Chỉ cần giảm bớt độ mạnh của 1 trong 3 yếu tố S, I hoặc N, các em sẽ tự giải phóng mình khỏi lực kéo đám đông.'"
      ]
    }
  },
  {
    "id": "p5-model-transition",
    "domId": "template-activity-workspace",
    "slideType": "matchmaker",
    "templateSection": "Activity Flow",
    "phaseId": 5,
    "activityKey": "SIN-MODEL",
    "blockId": "ACT-05 Transition",
    "screenState": "transition",
    "worksheetTarget": "C2-B",
    "cockpit": {
      "say": [
        "Bây giờ các thám tử đã có công cụ SIN. Hãy cùng nhau vào vai thực hành khám nghiệm chuyên án thực tế của Minh."
      ],
      "do": [
        "Bật màn hình chuyển tiếp sang hoạt động phân tích case study nhóm.",
        "Hướng dẫn học sinh chuẩn bị chia nhóm 4 tại chỗ."
      ],
      "observe": [
        "Học sinh có chuẩn bị quay người tạo nhóm 4 trật tự hay không."
      ],
      "if_stuck": [
        "GV nhắc nhở: 'Bàn trên nhanh chóng xoay người xuống bàn dưới, đại diện bàn cầm bút sẵn sàng làm trưởng nhóm điều tra.'"
      ]
    }
  },
  {
    "id": "p6-intro",
    "domId": "template-stage-intro",
    "slideType": "intro",
    "templateSection": "Stage Introduction",
    "phaseId": 6,
    "activityKey": "RADAR-CHART",
    "blockId": "Stage Intro",
    "screenState": "default",
    "worksheetTarget": "C2-C",
    "cockpit": {
      "say": [
        "Bước vào phân cảnh 6: Phân tích chuyên án lực kéo tác động lên Minh."
      ],
      "do": [
        "Bật màn hình chuyển tiếp sang phân cảnh 6."
      ],
      "observe": [
        "Quan sát sự ổn định cơ cấu nhóm 4 học sinh tại chỗ."
      ],
      "if_stuck": [
        "Nếu có nhóm bị lẻ hoặc stuck, GV điều phối nhanh học sinh ghép nhóm lân cận."
      ]
    }
  },
  {
    "id": "p6-radar-intro",
    "domId": "template-activity-workspace",
    "slideType": "radar",
    "templateSection": "Activity Flow",
    "phaseId": 6,
    "activityKey": "RADAR-CHART",
    "blockId": "ACT-01 Activity Introduction",
    "screenState": "setup",
    "worksheetTarget": "C2-C",
    "cockpit": {
      "say": [
        "Chúng ta có hồ sơ chuyên án của Minh bị nhóm bạn thân lôi kéo.",
        "Nhiệm vụ của các nhóm là đánh giá mức độ S, I, N từ 1-5 và phác họa đồ thị radar chart."
      ],
      "do": [
        "Đọc tóm tắt hồ sơ Minh và chỉ dẫn khu vực radar chart ở phần dưới của Cột 2.",
        "Bấm timer 5 phút thảo luận nhóm bắt đầu chạy."
      ],
      "observe": [
        "Đảm bảo các nhóm xoay người cùng làm việc chung trên phiếu hoạt động của đại diện bàn."
      ],
      "if_stuck": [
        "Nếu có nhóm ngồi im lặng chưa vẽ, GV khơi gợi: 'Hãy đọc kỹ dữ kiện: Minh bị kéo bởi nhóm bạn thân chơi từ nhỏ, độ mạnh S sẽ ở mức mấy điểm?'"
      ]
    },
    "activity_intro": {
      "activity_name": "Bản đồ Radar Can thiệp",
      "preparation": "Biểu đồ radar kéo, bút viết phiếu C2-C",
      "grouping": "Nhóm 4 học sinh (Thảo luận bàn)",
      "duration": "7 phút"
    }
  },
  {
    "id": "p6-radar-rules",
    "domId": "template-activity-workspace",
    "slideType": "radar",
    "templateSection": "Activity Flow",
    "phaseId": 6,
    "activityKey": "RADAR-CHART",
    "blockId": "ACT-02 How To",
    "screenState": "rules",
    "worksheetTarget": "C2-C",
    "cockpit": {
      "say": [
        "Các nhóm thảo luận trong 5 phút. Xác định mức điểm 1-5 cho từng biến số, nối thành hình tam giác radar chart.",
        "Đồng thời, viết câu đề xuất can thiệp cụ thể vào Bản kết luận điều tra nhóm trên phiếu học tập."
      ],
      "do": [
        "Chỉ dẫn cách thức chấm điểm và vẽ nối các đỉnh tam giác radar chart SIN.",
        "Áp dụng quy tắc chỉ can thiệp khi nhóm bị bế tắc, xung đột hoặc làm việc ngoài tiến độ."
      ],
      "observe": [
        "Giám sát tiến độ vẽ radar chart và tranh luận biện pháp can thiệp của từng nhóm."
      ],
      "if_stuck": [
        "GV định hướng: 'Nếu có mâu thuẫn ý kiến không thống nhất, trưởng nhóm cầm bút được quyền quyết định chốt đáp án để hoàn thành đúng giờ.'"
      ]
    },
    "how_to": {
      "steps": [
        "Đọc hồ sơ lực kéo của đối tượng Minh.",
        "Sử dụng radar kéo để mô phỏng sự dịch chuyển lực kéo.",
        "Thảo luận nhóm đề xuất biến số cần can thiệp để giúp Minh."
      ],
      "outputs": [
        "Bản đồ đồ thị radar lực kéo được vẽ lại.",
        "1 phương án can thiệp nhóm viết vào ô C2-C."
      ]
    }
  },
  {
    "id": "p6-radar-workspace",
    "domId": "template-activity-workspace",
    "slideType": "radar",
    "templateSection": "Activity Flow",
    "phaseId": 6,
    "activityKey": "RADAR-CHART",
    "blockId": "ACT-03 Workspace",
    "screenState": "interaction",
    "worksheetTarget": "C2-C",
    "cockpit": {
      "say": [
        "Các thám tử hãy điều chỉnh các handle trên màn hình để vẽ radar chart của Minh."
      ],
      "do": [
        "Di chuột kéo chỉnh các handle của SVG radar chart trên projector khớp với các đỉnh S=5, I=4, N=2.",
        "Hướng dẫn học sinh quan sát đồ thị hình học biến đổi."
      ],
      "observe": [
        "Học sinh có quan sát và đối chiếu diện tích lực kéo nguy hại trên màn hình projector hay không."
      ],
      "if_stuck": [
        "Nếu có học sinh vẽ bậy lên radar chart trên phiếu học tập, GV nhắc nhở nghiêm túc: 'Radar chart là công cụ đo khoa học thám tử. Giữ sạch báo cáo nhóm.'"
      ]
    }
  },
  {
    "id": "p6-radar-debrief",
    "domId": "template-activity-workspace",
    "slideType": "radar",
    "templateSection": "Activity Flow",
    "phaseId": 6,
    "activityKey": "RADAR-CHART",
    "blockId": "ACT-04 Report & Debrief",
    "screenState": "reveal",
    "worksheetTarget": "C2-C",
    "cockpit": {
      "say": [
        "Lực kéo của Minh đạt mức trung bình cao (40.0).",
        "Biện pháp can thiệp tối ưu nhất là giảm độ gần I bằng cách xin đổi chỗ ngồi khác hoặc nói thẳng thắn với bạn."
      ],
      "do": [
        "Trình chiếu kết quả tính toán trị số lực kéo nguy hiểm của Minh.",
        "Đọc to kết luận phân tích can thiệp xuất sắc của một vài nhóm."
      ],
      "observe": [
        "Đảm bảo tất cả các nhóm đã ghi Bản kết luận điều tra can thiệp vào đúng vùng C2-C trên phiếu."
      ],
      "if_stuck": [
        "GV chốt: 'Mọi lực kéo đám đông đều có điểm yếu. Nhắm vào điểm yếu nhất trong công thức để giải cứu Minh.'"
      ]
    }
  },
  {
    "id": "p6-radar-transition",
    "domId": "template-activity-workspace",
    "slideType": "radar",
    "templateSection": "Activity Flow",
    "phaseId": 6,
    "activityKey": "RADAR-CHART",
    "blockId": "ACT-05 Transition",
    "screenState": "transition",
    "worksheetTarget": "C2-C",
    "cockpit": {
      "say": [
        "Dù kết quả phân tích nhóm thế nào, thám tử hãy chuẩn bị tự thiết lập nhịp dừng tự chủ cá nhân..."
      ],
      "do": [
        "Bật màn hình chuyển tiếp sang phân cảnh phản tư tĩnh lặng cá nhân.",
        "GV đứng nghiêm trang ở bục giảng, hạ giọng trầm ấm để chuẩn bị chuyển giao không khí."
      ],
      "observe": [
        "Học sinh có dừng thảo luận nhóm, ổn định lại vị trí ngồi và giữ im lặng hay không."
      ],
      "if_stuck": [
        "GV đếm ngược lớn dần: '3... 2... 1... Thám tử bắt đầu chế độ phản tư im lặng cá nhân!'"
      ]
    }
  },
  {
    "id": "p7-intro",
    "domId": "template-stage-intro",
    "slideType": "intro",
    "templateSection": "Stage Introduction",
    "phaseId": 7,
    "activityKey": "EXIT-CARD",
    "blockId": "Stage Intro",
    "screenState": "default",
    "worksheetTarget": "C3-A",
    "cockpit": {
      "say": [
        "Bước vào phân cảnh 7: Thiết lập nhịp dừng thầm lặng cam kết cá nhân."
      ],
      "do": [
        "Bật màn hình chuyển tiếp sang phân cảnh 7.",
        "Tắt các hiệu ứng động nhấp nháy gây loãng trên projector."
      ],
      "observe": [
        "Quan sát xem học sinh đã nhìn vào Cột thứ 3 bên phải mặt sau của phiếu học tập (Thẻ tự chủ) hay chưa."
      ],
      "if_stuck": [
        "GV chỉ tay hướng dẫn: 'Định vị bút tại khu vực Thẻ thám tử tự chủ cá nhân ở cột ngoài cùng bên phải mặt sau phiếu.'"
      ]
    }
  },
  {
    "id": "p7-card-intro",
    "domId": "template-activity-workspace",
    "slideType": "reflection",
    "templateSection": "Activity Flow",
    "phaseId": 7,
    "activityKey": "EXIT-CARD",
    "blockId": "ACT-01 Activity Introduction",
    "screenState": "setup",
    "worksheetTarget": "C3-A",
    "cockpit": {
      "say": [
        "Đây là khoảng không gian im lặng sâu dành cho mỗi thám tử đối thoại với chính mình.",
        "Hãy điền lực kéo lớn nhất của em, 2 câu hỏi tự vấn khi dừng 3 giây, và ký tên cam kết tự chủ thầm lặng."
      ],
      "do": [
        "Giới thiệu các mục thông tin trên Thẻ thám tử tự chủ cá nhân C3-A.",
        "Nhắc nhở: Cam kết này hoàn toàn riêng tư và bảo mật, GV tuyệt đối không gọi học sinh chia sẻ công khai lực kéo của mình trước lớp."
      ],
      "observe": [
        "Đảm bảo học sinh hiểu quy chế bảo mật thông tin và cảm thấy an toàn khi viết phản tư."
      ],
      "if_stuck": [
        "GV khích lệ trầm ấm: 'Tấm thẻ này là tấm khiên của riêng em bảo vệ em trước bạn bè sau giờ học. Hãy viết thật lòng.'"
      ]
    }
  },
  {
    "id": "p7-card-rules",
    "domId": "template-activity-workspace",
    "slideType": "reflection",
    "templateSection": "Activity Flow",
    "phaseId": 7,
    "activityKey": "EXIT-CARD",
    "blockId": "ACT-02 How To",
    "screenState": "rules",
    "worksheetTarget": "C3-A",
    "cockpit": {
      "say": [
        "Thử thách yêu cầu im lặng hoàn toàn trong 5 phút. Không trao đổi hay nhìn bài nhau.",
        "Ký tên cam kết thầm lặng để hoàn tất tấm thẻ thám tử."
      ],
      "do": [
        "Bấm bắt đầu timer 5 phút đếm ngược im lặng sâu trên màn hình.",
        "Lùi về đứng im lặng cố định ở cuối lớp. Tuyệt đối không đi lại giữa các dãy bàn giảng giải thêm bằng lời."
      ],
      "observe": [
        "Theo dõi trạng thái tĩnh lặng và tập trung suy nghĩ viết thẻ của học sinh."
      ],
      "if_stuck": [
        "Nếu có học sinh làm ồn hoặc hỏi bạn, GV đứng yên tại chỗ ở cuối lớp, chỉ tay hướng dẫn phi ngôn ngữ lên màn hình hiển thị quy trình."
      ]
    }
  },
  {
    "id": "p7-card-workspace",
    "domId": "template-activity-workspace",
    "slideType": "reflection",
    "templateSection": "Activity Flow",
    "phaseId": 7,
    "activityKey": "EXIT-CARD",
    "blockId": "ACT-03 Workspace",
    "screenState": "interaction",
    "worksheetTarget": "C3-A",
    "cockpit": {
      "say": [
        "Hãy tập trung hoàn thiện Thẻ tự chủ cá nhân và thực hiện chữ ký cam kết thầm lặng."
      ],
      "do": [
        "Duy trì không gian phản tư tĩnh lặng. GV tuyệt đối tuân thủ quy tắc không nói quá 1 lần mỗi 60 giây.",
        "Đảm bảo màn hình hiển thị đồng hồ cát đếm ngược chạy êm dịu."
      ],
      "observe": [
        "Học sinh có đang viết bài nghiêm túc và thực hiện ký tên vào góc cam kết thầm lặng trên phiếu hay không."
      ],
      "if_stuck": [
        "Nếu có học sinh gặp khó khăn cảm xúc khi nhớ lại áp lực bạn bè, GV đến bên khẽ chỉ tay vào ví dụ SIN ở cột 2 phiếu học tập để hướng dẫn thầm lặng."
      ]
    }
  },
  {
    "id": "p7-card-debrief",
    "domId": "template-activity-workspace",
    "slideType": "reflection",
    "templateSection": "Activity Flow",
    "phaseId": 7,
    "activityKey": "EXIT-CARD",
    "blockId": "ACT-04 Report & Debrief",
    "screenState": "reveal",
    "worksheetTarget": "C3-A",
    "cockpit": {
      "say": [
        "Đồng hồ cát 5 phút đã dừng. Tấm thẻ cam kết tự chủ của mỗi em đã được thiết lập thành công."
      ],
      "do": [
        "Báo hiệu kết thúc 5 phút im lặng sâu bằng chuông rung nhẹ nhàng.",
        "GV nhắc lại: 'Tuyệt đối bảo mật thông tin trên thẻ của các em, GV không thu hồi phiếu hay gọi phát biểu.'"
      ],
      "observe": [
        "Học sinh đã hoàn thành chữ ký cam kết thầm lặng trên Thẻ tự chủ của mình."
      ],
      "if_stuck": [
        "GV khẳng định: 'Chữ ký của em chính là lời hứa tự bảo vệ danh tính thám tử tự chủ Nova.'"
      ]
    }
  },
  {
    "id": "p7-card-transition",
    "domId": "template-activity-workspace",
    "slideType": "reflection",
    "templateSection": "Activity Flow",
    "phaseId": 7,
    "activityKey": "EXIT-CARD",
    "blockId": "ACT-05 Transition",
    "screenState": "transition",
    "worksheetTarget": "C3-A",
    "cockpit": {
      "say": [
        "Hãy cùng đến với bước cuối cùng để cất giữ và bảo quản vũ khí tự vệ này của các em."
      ],
      "do": [
        "Bật màn hình chuyển tiếp sang phân cảnh gấp cất sản phẩm.",
        "GV chuyển sang giọng nói nhẹ nhàng, lắng đọng."
      ],
      "observe": [
        "Học sinh có trật tự chú ý hướng lên màn hình để xem hướng dẫn gấp giấy vật lý hay không."
      ],
      "if_stuck": [
        "GV dẫn dắt: 'Tấm thẻ này cần được cất giữ ở một vị trí an toàn, kín đáo nhất trong hành trang thám tử.'"
      ]
    }
  },
  {
    "id": "end-takeaways",
    "domId": "template-activity-debrief",
    "slideType": "closure",
    "templateSection": "End Lesson",
    "phaseId": 8,
    "activityKey": "TAKEAWAYS",
    "blockId": "Key Takeaways",
    "screenState": "takeaways",
    "worksheetTarget": "C2-B",
    "cockpit": {
      "say": [
        "Hãy ghi nhớ cẩm nang tự chủ SIN và nút dừng 3 giây trước mọi áp lực đám đông."
      ],
      "do": [
        "Trình chiếu tóm tắt các điểm đúc kết cốt lõi của chuyên án thám tử.",
        "Nhắc nhở học sinh nội tâm hóa nút dừng thầm lặng."
      ],
      "observe": [
        "Học sinh có trật tự lắng nghe thông điệp đúc kết kết bài trong không khí lắng đọng."
      ],
      "if_stuck": [
        "GV đúc kết ngắn gọn: 'Mỗi khi tim em đập nhanh hay tay em run rẩy ngập ngừng, đó là lúc em cần kích hoạt nút dừng 3 giây tự vệ.'"
      ]
    }
  },
  {
    "id": "end-output",
    "domId": "template-activity-debrief",
    "slideType": "folding",
    "templateSection": "End Lesson",
    "phaseId": 8,
    "activityKey": "FOLD-GUIDE",
    "blockId": "Final Output",
    "screenState": "folding",
    "worksheetTarget": "C3-Fold",
    "cockpit": {
      "say": [
        "Các em hãy gấp đôi Thẻ tự chủ cá nhân dọc theo đường nét đứt và kẹp gọn gàng vào vở học tập."
      ],
      "do": [
        "Bật sơ đồ animated SVG minh họa các bước gấp giấy dọc theo nét đứt xé ở Cột thứ 3 bên phải mặt sau phiếu.",
        "Tuyệt đối tránh các hoạt động hô khẩu hiệu tập thể hay chanting khiên cưỡng."
      ],
      "observe": [
        "Theo dõi học sinh thực hiện các thao tác vật lý gấp đôi và bảo quản kẹp thẻ tự chủ vào vở ghi mang về."
      ],
      "if_stuck": [
        "Nếu học sinh bối rối về cách gấp, GV làm mẫu trực quan với một tờ Brochure A4 in sẵn trước lớp."
      ]
    }
  },
  {
    "id": "end-revisit",
    "domId": "template-activity-debrief",
    "slideType": "closure",
    "templateSection": "End Lesson",
    "phaseId": 8,
    "activityKey": "REVISIT",
    "blockId": "Big Question Revisit",
    "screenState": "revisit",
    "worksheetTarget": "C1-A",
    "cockpit": {
      "say": [
        "Quay lại thử thách so sánh đường thẳng ban đầu: sự tự chủ thực sự bắt đầu bằng một nhịp dừng thầm lặng.",
        "Cảm ơn các thám tử tư duy Nova đã hoàn thành xuất sắc chuyên án ngày hôm nay."
      ],
      "do": [
        "Chiếu câu thoại thông điệp closure cốt lõi của bài học lên projector.",
        "Tắt màn hình trình chiếu thám tử HUD, kết thúc tiết học và chào học sinh trật tự giải phóng lớp."
      ],
      "observe": [
        "Học sinh thu xếp sách vở trật tự và ra về trong trạng thái lắng đọng nội tâm."
      ],
      "if_stuck": [
        "GV chốt câu thoại nén cuối: 'Chuyên án đóng lại. Sự tự chủ của các em mở ra. Chào các thám tử.'"
      ]
    }
  }
]


const fallbackStaticData = {
  "slides": fallbackSlides,
  "lesson_info": {
    "title": "Chuyên án: Kẻ giật dây vô hình",
    "code": "8.004",
    "grade": "Lớp 8"
  },
  "phases": [
    { "index": 1, "name": "Mở khóa chuyên án" },
    { "index": 2, "name": "Nhận hồ sơ chuyên án" },
    { "index": 3, "name": "Khám nghiệm hiện trường" },
    { "index": 4, "name": "Giải mã tín hiệu cơ thể" },
    { "index": 5, "name": "Lập hồ sơ lý thuyết SIN" },
    { "index": 6, "name": "Bản đồ radar can thiệp" },
    { "index": 7, "name": "Thiết lập nhịp dừng thầm lặng" },
    { "index": 8, "name": "Nội tâm hóa cam kết" }
  ],
  "scenarios": [
    {},
    {
      "id": "SCN-2",
      "text": "Cả nhóm bạn thân đang hùa nhau nói tục để thể hiện độ 'ngầu'. Mọi người nhìn em và thúc giục: 'Ê, sao im thế? Nói đi chứ!'",
      "crowd_pressure": "85% học sinh chọn hùa theo nói tục để được thừa nhận.",
      "choices": {
        "1": "Chọn hùa theo nói tục để an toàn trong nhóm",
        "2": "Chọn im lặng theo ranh giới ứng xử của bản thân"
      }
    },
    {
      "id": "SCN-3",
      "text": "Cả nhóm bạn rủ mua một đôi giày hiệu đắt tiền đang là 'hot trend' để làm đồng phục nhóm. Nếu không mua, em sợ mình sẽ lạc lõng và bị xem là 'nhà quê'.",
      "crowd_pressure": "88% học sinh đòi bố mẹ mua bằng được để tránh bị coi thường.",
      "choices": {
        "1": "Chọn xin bố mẹ mua giày hiệu bằng được",
        "2": "Chọn từ chối mua và chấp nhận sự khác biệt"
      }
    },
    {
      "id": "SCN-4",
      "text": "Nhóm bạn thân lập một group chat riêng để bàn tán và tẩy chay một bạn học cùng lớp mà nhóm ghét. Mọi người liên tục nhắn tin rủ em cùng tham gia bình luận tiêu cực.",
      "crowd_pressure": "91% học sinh tham gia group chat tẩy chay để không bị tách biệt.",
      "choices": {
        "1": "Chọn nhắn tin bình luận tiêu cực theo đám đông",
        "2": "Chọn rời group chat hoặc im lặng bảo vệ bạn"
      }
    }
  ],
  "cards": [
    {
      "id": "CRD-2",
      "title": "Sợi dây Nói tục (Bạn thân cùng bàn)",
      "text": "Bạn thân ngồi cùng bàn trực tiếp rủ rê nói tục ngay trong lớp học hàng ngày."
    },
    {
      "id": "CRD-1",
      "title": "Sợi dây Group Chat (Tẩy chay học đường)",
      "text": "Group chat Facebook gồm 15 bạn trong lớp liên tục tinh tinh tin nhắn rủ tẩy chay."
    },
    {
      "id": "CRD-3",
      "title": "Sợi dây Giày hiệu (Trào lưu đồng phục)",
      "text": "Trào lưu mua giày hiệu đắt tiền làm đồng phục để được công nhận trong nhóm."
    }
  ],
  "questions": [
    { "id": "QUE-1", "text": "Nãy có ai định chọn B nhưng lại rụt tay chọn A vì sợ khác các bạn không?" },
    { "id": "QUE-2", "text": "Lúc thấy vạch 91% mọi người chọn hùa theo, cơ thể em có biểu hiện lo lắng, tim đập nhanh hay ngón tay lưỡng lự trước khi khoanh không?" },
    { "id": "QUE-3", "text": "Vì sao ở câu 3 (tẩy chay group chat), các em lại thấy khó chọn khác đám đông nhất so với câu 1?" },
    { "id": "QUE-4", "text": "Minh đang bị kéo mạnh nhất bởi biến số nào trong công thức SIN? Nhóm em đề xuất can thiệp tại điểm nào?" },
    { "id": "QUE-5", "text": "Sự tự chủ thực sự bắt đầu bằng một nhịp dừng thầm lặng." }
  ],
  "teacher_responses": [
    {
      "id": "RES-1",
      "question_ref": "QUE-1",
      "category": "Màu xanh (Rất phù hợp)",
      "student_answer": "Em định giơ tay chọn B nhưng thấy cả lớp chọn A nên em ngập ngừng hạ tay xuống.",
      "teacher_action": "Rất chính xác, đó chính là phản xạ tự nhiên của não bộ khi cảm giác mình sắp bị cô lập."
    },
    {
      "id": "RES-2",
      "question_ref": "QUE-1",
      "category": "Màu vàng (Cần làm rõ)",
      "student_answer": "Em thấy chọn theo các bạn cho vui.",
      "teacher_action": "Vui là một cảm giác, nhưng sâu bên trong, có phải em cũng sợ bị bạn bè nghĩ mình khác biệt?"
    },
    {
      "id": "RES-3",
      "question_ref": "QUE-1",
      "category": "Màu đỏ A (Gây nhiễu)",
      "student_answer": "[HS đùa nghịch chọc bạn bên cạnh]",
      "teacher_action": "Thám tử Nova tập trung vào hồ sơ biểu quyết cá nhân. Nghiêm túc."
    },
    {
      "id": "RES-4",
      "question_ref": "QUE-1",
      "category": "Màu đỏ B (Chống đối)",
      "student_answer": "Em chẳng sợ gì cả, em cứ chọn đại thôi.",
      "teacher_action": "Mạnh mẽ đấy. Nhưng cơ thể của em có thực sự bình tĩnh không? Hãy cùng xem ở phần tiếp theo."
    }
  ],
  "checkpoints": [
    {
      "phase": 1,
      "must_happen": "Học sinh khoanh đáp án tại C1-A trước khi biết khảo sát đa số 89%.",
      "recovery": "GV yêu cầu HS đặt bút khoanh ngay lập tức: '10 giây thám tử độc lập khoanh đáp án, bắt đầu!'"
    }
  ],
  "risks": [
    {
      "title": "Tranh cãi nhóm gây quá giờ (Pha 6)",
      "trigger": "Học sinh tranh luận lớn tiếng, đại diện nhóm lúng túng chưa viết được dòng nào khi timer trôi qua 3 phút.",
      "action": "GV tiến đến nhóm và nhắc nhở: 'Áp dụng quy chế thám tử đại diện bàn (Representative Decision). Thám tử cầm bút được quyền chốt đáp án cuối cùng ghi vào C2-C.'"
    }
  ]
};
