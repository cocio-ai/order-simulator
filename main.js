document.addEventListener("DOMContentLoaded", () => {
    
    const prefs = {
        "016000":"北海道(札幌周辺)","011000":"北海道(宗谷)","012000":"北海道(上川・留萌)","013000":"北海道(網走・北見・紋別)","014100":"北海道(十勝)","014030":"北海道(釧路・根室)","015000":"北海道(胆振・日高)","017000":"北海道(渡島・檜山)",
        "020000":"青森県","030000":"岩手県","040000":"宮城県","050000":"秋田県",
        "060000":"山形県","070000":"福島県","080000":"茨城県","090000":"栃木県","100000":"群馬県",
        "110000":"埼玉県","120000":"千葉県","130000":"東京都","140000":"神奈川県","150000":"新潟県",
        "160000":"富山県","170000":"石川県","180000":"福井県","190000":"山梨県","200000":"長野県",
        "210000":"岐阜県","220000":"静岡県","230000":"愛知県","240000":"三重県","250000":"滋賀県",
        "260000":"京都府","270000":"大阪府","280000":"兵庫県","290000":"奈良県","300000":"和歌山県",
        "310000":"鳥取県","320000":"島根県","330000":"岡山県","340000":"広島県","350000":"山口県",
        "360000":"徳島県","370000":"香川県","380000":"愛媛県","390000":"高知県","400000":"福岡県",
        "410000":"佐賀県","420000":"長崎県","430000":"熊本県","440000":"大分県","450000":"宮崎県",
        "460100":"鹿児島県","460040":"鹿児島県(奄美)","471000":"沖縄県(本島)","472000":"沖縄県(石垣)","473000":"沖縄県(宮古)","474000":"沖縄県(大東島)"
    };

    const prefSelect = document.getElementById('prefecture');
    if(prefSelect) {
        prefSelect.innerHTML = '<option value="">-- 都道府県 --</option>';
        Object.keys(prefs).forEach(k => { prefSelect.appendChild(new Option(prefs[k], k)); });
    }

    const daysArr = ['mon','tue','wed','thu','fri','sat','sun'];
    const daysLabel = ['月','火','水','木','金','土','日'];
    const drContainer = document.getElementById('dayRatioBoxes');
    if(drContainer) {
        drContainer.innerHTML = '';
        daysArr.forEach((d, i) => {
            let html = `<div class="day-ratio-box ${d==='sat'?'day-sat':(d==='sun'?'day-sun':'')}"><label>${daysLabel[i]}</label><select id="ratio_${d}">`;
            for(let v=0.3; v<=2.0; v+=0.1) html += `<option value="${v.toFixed(1)}"${v.toFixed(1)==='1.0'?' selected':''}>${v.toFixed(1)}</option>`;
            html += `</select></div>`;
            drContainer.innerHTML += html;
        });
    }

    const getWeekDayStr = (dateObj) => {
        return ['日','月','火','水','木','金','土'][dateObj.getDay()];
    };

    // 【第2弾 1-4】innerHTML へ埋め込むユーザー由来文字列（イベント名・店舗名・分類名）のエスケープ
    const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    // 【第2弾 1-6】バックアップデータの構造検証。復元前に呼び、壊れたデータで上書きしないために使う
    const validateBackupData = (parsed) => {
        if (!parsed || typeof parsed !== 'object') return { ok: false, reason: 'データがオブジェクトではありません' };
        if (!parsed.stores || typeof parsed.stores !== 'object' || Array.isArray(parsed.stores)) return { ok: false, reason: 'stores が見つからないか、形式が正しくありません' };
        const storeNames = Object.keys(parsed.stores);
        let categoryCount = 0;
        for (const name of storeNames) {
            const st = parsed.stores[name];
            if (!st || typeof st !== 'object' || Array.isArray(st)) return { ok: false, reason: `店舗「${name}」のデータ形式が正しくありません` };
            if (!st.categories || typeof st.categories !== 'object' || Array.isArray(st.categories)) return { ok: false, reason: `店舗「${name}」の categories が見つからないか、形式が正しくありません` };
            categoryCount += Object.keys(st.categories).length;
        }
        return { ok: true, storeCount: storeNames.length, categoryCount };
    };

    const initializeDateAndTime = () => {
        const now = new Date();
        const target = new Date(now);
        const offset = (now.getHours() >= 11) ? 2 : 1;
        target.setDate(now.getDate() + offset);
        
        const dateInput = document.getElementById('targetDateInput');
        if(dateInput) {
            const y = target.getFullYear();
            const m = String(target.getMonth() + 1).padStart(2, '0');
            const d = String(target.getDate()).padStart(2, '0');
            
            dateInput.value = `${y}-${m}-${d}`;
            const days = ['sun','mon','tue','wed','thu','fri','sat'];
            document.getElementById('targetDay').value = days[target.getDay()];
            Logic.updateDateUI();
        }
    };

    const State = {
        data: { version: 2, currentStore: "", currentCategory: "", stores: {} },
        load() {
            try {
                const rawV2 = localStorage.getItem('oms_unified_state_v2');
                if (rawV2) {
                    const parsedV2 = JSON.parse(rawV2);
                    if (parsedV2 && parsedV2.stores && Object.keys(parsedV2.stores).length > 0) {
                        this.data = parsedV2;
                    }
                }
                if (this.data && this.data.stores) {
                    Object.keys(this.data.stores).forEach(s => {
                        if (!this.data.stores[s].events) this.data.stores[s].events = [];
                        if (this.data.stores[s].categories) {
                            Object.keys(this.data.stores[s].categories).forEach(c => {
                                let cat = this.data.stores[s].categories[c];
                                if (typeof cat.learnedCoeff === 'undefined') cat.learnedCoeff = 1.0;
                                if (typeof cat.categoryCoeff === 'undefined') cat.categoryCoeff = "1.0";
                                if (typeof cat.history === 'undefined') cat.history = {};
                            });
                        }
                    });
                }
                this.pruneOldHistory();
            } catch(e) { console.error("Load Error"); }
        },
        // 【#3修正】履歴の保持上限：対象日が90日より古いレコードを間引く（直近の学習データは残る）
        pruneOldHistory() {
            if (!this.data || !this.data.stores) return;
            const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 90);
            const cutoffStr = cutoff.getFullYear() + "-" + String(cutoff.getMonth() + 1).padStart(2, '0') + "-" + String(cutoff.getDate()).padStart(2, '0');
            Object.values(this.data.stores).forEach(store => {
                if (!store || !store.categories) return;
                Object.values(store.categories).forEach(cat => {
                    if (!cat || !cat.history) return;
                    Object.keys(cat.history).forEach(dStr => {
                        if (/^\d{4}-\d{2}-\d{2}$/.test(dStr) && dStr < cutoffStr) delete cat.history[dStr];
                    });
                });
            });
        },
        // 【#3修正】保存失敗を握りつぶさず、画面に警告バナーを出す。成功時は保存インジケーターを表示する
        save() {
            this.pruneOldHistory();
            try {
                localStorage.setItem('oms_unified_state_v2', JSON.stringify(this.data));
                UI.hideSaveError();
                UI.showSaveIndicator();
                if (window.CloudSync) window.CloudSync.schedulePush();
            } catch(e) {
                console.error("Save Error", e);
                UI.showSaveError();
            }
        },
        ensureStore(storeName) {
            if (!storeName) return;
            if (!this.data.stores[storeName]) this.data.stores[storeName] = { prefecture: "230000", cityArea: "", categories: {}, events: [] };
        },
        updateInputData() {
            const store = this.data.currentStore; const cat = this.data.currentCategory;
            if (!store || !cat) return;
            this.ensureStore(store);
            if (!this.data.stores[store].categories) this.data.stores[store].categories = {};
            
            const existingCat = this.data.stores[store].categories[cat] || {};
            const existingLearned = existingCat.learnedCoeff ? existingCat.learnedCoeff : 1.0;
            const existingHistory = existingCat.history || {};

            this.data.stores[store].categories[cat] = {
                avgSales: document.getElementById('avgSales').value,
                currentStock: document.getElementById('currentStock').value,
                maxSales: document.getElementById('maxSales').value,
                minSales: document.getElementById('minSales').value,
                avgWaste: document.getElementById('avgWaste').value,
                avgShortageRate: document.getElementById('avgShortageRate').value,
                minDisplayQty: document.getElementById('minDisplayQty').value,
                categoryCoeff: document.getElementById('categoryCoeff').value,
                learnedCoeff: existingLearned, 
                history: existingHistory,
                ratios: {
                    mon: document.getElementById('ratio_mon').value, tue: document.getElementById('ratio_tue').value,
                    wed: document.getElementById('ratio_wed').value, thu: document.getElementById('ratio_thu').value,
                    fri: document.getElementById('ratio_fri').value, sat: document.getElementById('ratio_sat').value,
                    sun: document.getElementById('ratio_sun').value
                }
            };
            this.save();
        },
        // 【フェーズ0】朝在庫（現在庫入力値）と販売可能数（朝在庫＋発注数）も同じレコードに記録する。記録のみで発注量は変えない
        saveHistory(targetDateStr, predQty, morningStock, orderQty, stockCap) {
            if(!targetDateStr || isNaN(predQty)) return;
            const store = this.data.currentStore; const cat = this.data.currentCategory;
            if (!store || !cat) return;
            this.ensureStore(store);
            if(!this.data.stores[store].categories[cat].history) this.data.stores[store].categories[cat].history = {};
            
            const now = new Date();
            const proposalDateStr = now.getFullYear() + "-" + String(now.getMonth()+1).padStart(2, '0') + "-" + String(now.getDate()).padStart(2, '0');
            
            const existing = this.data.stores[store].categories[cat].history[targetDateStr];
            if (existing && typeof existing === 'object' && existing.isLearned) return; 

            const record = {
                pred: predQty, orderDate: proposalDateStr, isLearned: false, actual: ""        
            };
            const ms = parseInt(morningStock); const oq = parseInt(orderQty);
            if (!isNaN(ms) && !isNaN(oq)) {
                record.morningStock = ms;
                // 【B仕様 2026-12-16】鮮度24H以下は朝在庫の差引上限（予測の2割）を記録し、
                // 販売可能数も上限適用後の値で揃える。旧レコード（stockCapなし）は従来どおり全額
                const cap = parseFloat(stockCap);
                if (!isNaN(cap) && isFinite(cap)) {
                    record.stockCap = Math.round(cap * 10) / 10;
                    record.available = Math.min(ms, cap) + oq;
                } else {
                    record.available = ms + oq;
                }
            }
            this.data.stores[store].categories[cat].history[targetDateStr] = record;
            this.save();
        }
    };

    const Events = {
        add() {
            const store = State.data.currentStore;
            if(!store || store === "__NEW__") return alert("店舗を選択してください");
            const date = document.getElementById('evDate').value;
            const name = document.getElementById('evName').value.trim();
            const cat = document.getElementById('evCategory').value;
            const coeff = parseFloat(document.getElementById('evCoeff').value);
            
            if(!date || !name || isNaN(coeff)) return alert("日付、名前、倍率をすべて入力してください");
            State.ensureStore(store);
            State.data.stores[store].events.push({ id: Date.now(), date, name, category: cat, coeff });
            State.save();
            document.getElementById('evName').value = "";
            this.renderList(); Logic.calculate(false, false);
        },
        remove(id) {
            const store = State.data.currentStore;
            if(!store) return;
            State.data.stores[store].events = State.data.stores[store].events.filter(e => e.id !== id);
            State.save();
            this.renderList(); Logic.calculate(false, false);
        },
        renderList() {
            const store = State.data.currentStore;
            const container = document.getElementById('eventListContainer');
            if(!store || !State.data.stores[store] || !State.data.stores[store].events || State.data.stores[store].events.length === 0) {
                container.innerHTML = '<div style="color:var(--text-sub); text-align:center;">登録されているイベントはありません</div>'; return;
            }
            let html = '';
            State.data.stores[store].events.forEach(e => {
                const catLabel = e.category === "ALL" ? "全分類" : e.category;
                html += `
                    <div style="display:flex; justify-content:space-between; align-items:center; background:#f2f2f7; padding:12px; border-radius:8px; margin-bottom:8px;">
                        <div>
                            <strong style="color:var(--seven-red); margin-right:8px;">${e.date}</strong> 
                            <span style="font-weight: bold;">${escapeHtml(e.name)}</span> 
                            <span style="font-size: 0.8rem; margin-left: 4px;">(${escapeHtml(catLabel)})</span> 
                            <strong style="margin-left: 8px;">×${e.coeff.toFixed(1)}</strong>
                        </div>
                        <button onclick="Events.remove(${e.id})" style="background:none; border:none; font-size:1.4rem; cursor:pointer;">×</button>
                    </div>
                `;
            });
            container.innerHTML = html;
        }
    };
    window.Events = Events;

    const TrendEngine = {
        getTrendCoeff(store, cat) {
            let coeff = 1.0; let msg = ""; let trendStatus = "NONE"; let diffPercent = 0;
            if (!["調理麺", "カップ麺", "スパゲティパスタ"].includes(cat)) return { coeff, msg, trendStatus, diffPercent };

            const history = State.data.stores[store]?.categories[cat]?.history;
            if (!history) return { coeff, msg, trendStatus, diffPercent };

            const dates = Object.keys(history).sort((a, b) => b.localeCompare(a));
            let recentActuals = []; let pastActuals = [];

            dates.forEach(d => {
                const h = history[d];
                if (h && typeof h === 'object' && h.isLearned && h.actual !== "") {
                    const act = parseFloat(h.actual);
                    if (!isNaN(act)) {
                        if (recentActuals.length < 5) recentActuals.push(act);
                        else if (pastActuals.length < 10) pastActuals.push(act);
                    }
                }
            });

            if (recentActuals.length >= 3 && pastActuals.length >= 5) {
                const recentAvg = recentActuals.reduce((a, b) => a + b, 0) / recentActuals.length;
                const pastAvg = pastActuals.reduce((a, b) => a + b, 0) / pastActuals.length;
                if (pastAvg > 0) {
                    const ratio = recentAvg / pastAvg;
                    diffPercent = Math.round((ratio - 1.0) * 100);
                    if (ratio > 1.1) {
                        coeff = Math.min(1.2, 1.0 + ((ratio - 1.0) * 0.5));
                        msg = `📈 上昇トレンド検知: 直近の嗜好高まりを補正 (×${coeff.toFixed(2)})`; trendStatus = "UP";
                    } else if (ratio < 0.9) {
                        coeff = Math.max(0.8, 1.0 - ((1.0 - ratio) * 0.5));
                        msg = `📉 下降トレンド検知: 食べ飽き・嗜好の変化を補正 (×${coeff.toFixed(2)})`; trendStatus = "DOWN";
                    }
                }
            }
            return { coeff, msg, trendStatus, diffPercent };
        }
    };

    const AIStatusDashboard = {
        render() {
            const store = State.data.currentStore; const cat = State.data.currentCategory;
            const container = document.getElementById('aiDashboardContainer');
            if (!container) return;
            
            if (!store || !cat) {
                container.innerHTML = '';
                return;
            }

            const history = State.data.stores[store]?.categories[cat]?.history || {};
            let learnedCount = 0;
            Object.keys(history).forEach(dStr => {
                if (history[dStr] && history[dStr].isLearned) learnedCount++;
            });

            const REQUIRED_TARGET = 28;
            const progressPercent = Math.min(100, Math.round((learnedCount / REQUIRED_TARGET) * 100));
            const trendInfo = TrendEngine.getTrendCoeff(store, cat);
            
            let trendBadge = `<span style="color:#8e8e93; font-weight:bold;">➡️ 安定</span>`;
            if (trendInfo.trendStatus === "UP") trendBadge = `<span style="color:#d32f2f; font-weight:900;">📈 上昇傾向 (+${trendInfo.diffPercent}%)</span>`;
            else if (trendInfo.trendStatus === "DOWN") trendBadge = `<span style="color:#1976d2; font-weight:900;">📉 下降傾向 (${trendInfo.diffPercent}%)</span>`;

            const currentLearnedCoeff = State.data.stores[store]?.categories[cat]?.learnedCoeff || 1.0;

            container.innerHTML = `
                <div class="card" style="padding:16px; border: 2px solid var(--border); margin-bottom: 0;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 12px;">
                        <span style="font-weight:bold; font-size: 1.1rem;">🤖 AI分析情報 <span style="font-size:0.9rem; color:var(--text-sub);">[${escapeHtml(cat)}]</span></span>
                        <span style="font-weight:bold; color:var(--seven-green);">蓄積データ: ${learnedCount}件</span>
                    </div>
                    <div style="margin-bottom: 16px;">
                        <div style="display:flex; justify-content:space-between; font-size:0.9rem; margin-bottom:4px;">
                            <span>最適化目標 (28件)</span>
                            <strong>${progressPercent}%</strong>
                        </div>
                        <div style="width:100%; background:#e5e5ea; height:12px; border-radius:6px; overflow:hidden;">
                            <div style="width:${progressPercent}%; background:var(--seven-red); height:100%;"></div>
                        </div>
                    </div>
                    <div class="grid-2" style="background: #f2f2f7; padding: 12px; border-radius: 8px;">
                        <div>
                            <div style="color:var(--text-sub); font-size:0.85rem; font-weight:bold;">トレンド判定</div>
                            <div style="margin-top:4px; font-size:1rem;">${trendBadge}</div>
                        </div>
                        <div>
                            <div style="color:var(--text-sub); font-size:0.85rem; font-weight:bold;">現在のAI学習補正</div>
                            <div style="margin-top:4px; font-weight:900; font-size:1.1rem;">× ${currentLearnedCoeff.toFixed(2)}</div>
                        </div>
                    </div>
                </div>
            `;
        }
    };
    window.AIStatusDashboard = AIStatusDashboard;

    // ==========================================
    // 【第2弾 2-1 実装 2026-12-15】曜日比率のAI最適化
    // 旧方式（実績の平均の形をそのまま比率にする）は、在庫律速日の頭打ち実績に引きずられ、
    // 予測の曜日別バイアスを直せなかった（実データで週末過大・火曜過小を確認）。
    // 新方式：曜日ごとの「実績/予測」中央値（在庫律速日は除外）を形だけ正規化し、
    // 現在の比率に掛けて修正する。水準は学習係数/KMの担当、形は比率の担当、と分ける。
    const AIOptimizer = {
        // history と現在の比率から提案比率を計算する純関数。提案が無ければ null
        computeRatios(history, currentRatios) {
            const dayKeys = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
            const today = new Date();
            const cutoffDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 56);
            const cutoff = cutoffDate.getFullYear() + "-" + String(cutoffDate.getMonth() + 1).padStart(2, '0') + "-" + String(cutoffDate.getDate()).padStart(2, '0');
            const collect = (since) => {
                const by = { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] };
                let n = 0;
                Object.keys(history || {}).forEach(dStr => {
                    if (dStr < since) return;
                    const h = history[dStr];
                    if (!h || typeof h !== 'object' || !h.isLearned) return;
                    const pred = parseFloat(h.pred); const act = parseFloat(h.actual);
                    if (isNaN(pred) || pred <= 0 || isNaN(act)) return;
                    const ea = KmStats.effectiveAvailable(h);
                    if (!isNaN(ea) && act >= ea) return; // 在庫律速日は需要を表さないので除外
                    const parts = dStr.split('-').map(Number);
                    if (parts.length !== 3 || parts.some(isNaN)) return;
                    const dayKey = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date(parts[0], parts[1] - 1, parts[2]).getDay()];
                    by[dayKey].push(act / pred); n++;
                });
                return { by, n };
            };
            let { by, n } = collect(cutoff);
            if (n < 28) { const all = collect('0000-00-00'); by = all.by; n = all.n; }
            const median = (arr) => {
                const s = [...arr].sort((a, b) => a - b);
                const mid = Math.floor(s.length / 2);
                return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
            };
            const med = {};
            dayKeys.forEach(d => { if (by[d].length >= 3) med[d] = median(by[d]); });
            if (Object.keys(med).length < 4) return null;
            const rep = Object.values(med).reduce((a, b) => a + b, 0) / Object.keys(med).length;
            if (!(rep > 0)) return null;
            const newRatios = {}; let changed = false;
            dayKeys.forEach(d => {
                const cur = parseFloat((currentRatios || {})[d]) || 1.0;
                let next = cur;
                if (typeof med[d] !== 'undefined') {
                    const corr = Math.max(0.7, Math.min(1.4, med[d] / rep));
                    next = Math.max(0.3, Math.min(2.0, Math.round(cur * corr * 10) / 10));
                }
                newRatios[d] = next;
                if (next !== cur) changed = true;
            });
            return changed ? newRatios : null;
        },
        learnedCount(history) {
            return Object.values(history || {}).filter(h => h && typeof h === 'object' && h.isLearned).length;
        },
        checkAndRenderProposal() {
            const store = State.data.currentStore; const cat = State.data.currentCategory;
            const container = document.getElementById('aiProposalContainer');
            if (!container) return;
            if (!store || !cat) { container.style.display = 'none'; return; }
            const catData = State.data.stores[store]?.categories[cat];
            const history = catData?.history || {};
            if (this.learnedCount(history) < 28) { container.style.display = 'none'; return; }
            const newRatios = this.computeRatios(history, catData.ratios);
            if (!newRatios) { container.style.display = 'none'; return; }
            window._pendingAiRatios = newRatios;
            const labels = { mon: '月', tue: '火', wed: '水', thu: '木', fri: '金', sat: '土', sun: '日' };
            const cells = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(d => {
                const cur = parseFloat((catData.ratios || {})[d]) || 1.0;
                const next = newRatios[d];
                const style = next !== cur ? 'font-weight:900; color:var(--seven-red);' : 'color:#888;';
                return `<div style="text-align:center; ${style}">${labels[d]}<br>${cur.toFixed(1)}${next !== cur ? '→' + next.toFixed(1) : ''}</div>`;
            }).join('');
            container.innerHTML = `
                <div class="card" style="background: #fff5e6; border: 2px solid var(--seven-red); margin-bottom: 0;">
                    <div style="font-weight:bold; font-size: 1.1rem; color: var(--seven-red); margin-bottom: 12px;">🧠 AI曜日比率の最適化提案</div>
                    <div style="font-size: 0.95rem; margin-bottom: 12px;">直近8週間の「実績÷予測」の曜日別中央値から、予測の曜日の偏りを直す比率を算出しました（在庫で止まった日は除いています）。</div>
                    <div style="display:flex; justify-content:space-between; gap:4px; margin-bottom:16px; font-size:0.95rem;">${cells}</div>
                    <div style="display: flex; flex-direction: column; gap: 12px;">
                        <button onclick="AIOptimizer.applyProposal()" class="btn btn-primary" style="min-height: 48px; font-size: 1.1rem;">現在の分類だけを更新</button>
                        <button onclick="AIOptimizer.applyAllProposals()" class="btn btn-outline" style="min-height: 48px; font-size: 1.1rem; border-color: var(--seven-red); color: var(--seven-red); font-weight: bold;">条件を満たす「全分類」を一括更新</button>
                    </div>
                </div>
            `;
            container.style.display = 'block';
        },
        applyProposal() {
            if (!window._pendingAiRatios) return;
            const r = window._pendingAiRatios;
            ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].forEach(d => {
                const el = document.getElementById('ratio_' + d);
                if (el && r[d]) el.value = r[d].toFixed(1);
            });
            State.updateInputData(); Logic.calculate(false, false);
            alert("曜日比率が正しく更新されました！");
            document.getElementById('aiProposalContainer').style.display = 'none';
        },
        applyAllProposals() {
            const store = State.data.currentStore;
            if (!store || !State.data.stores[store]) return;
            let updatedCats = [];
            Object.keys(State.data.stores[store].categories).forEach(c => {
                const catData = State.data.stores[store].categories[c];
                const history = catData.history || {};
                if (this.learnedCount(history) < 28) return;
                const newRatios = this.computeRatios(history, catData.ratios);
                if (!newRatios) return;
                if (!catData.ratios) catData.ratios = { mon: "1.0", tue: "1.0", wed: "1.0", thu: "1.0", fri: "1.0", sat: "1.0", sun: "1.0" };
                Object.keys(newRatios).forEach(d => { catData.ratios[d] = newRatios[d].toFixed(1); });
                updatedCats.push(c);
            });
            if (updatedCats.length > 0) {
                State.save();
                UI.restoreCategoryInputs();
                Logic.calculate(false, false);
                alert(`以下の分類の曜日比率をAIで一括最適化しました！\n\n${updatedCats.join(", ")}`);
                document.getElementById('aiProposalContainer').style.display = 'none';
            } else {
                alert("一括最適化に必要なデータ（28件以上）が蓄積されている分類がありませんでした。");
            }
        }
    };
    window.AIOptimizer = AIOptimizer;
    // ==========================================

    const ChartModule = {
        chart: null,
        render(history) {
            const canvas = document.getElementById('learningChart');
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            const dates = Object.keys(history).sort((a, b) => b.localeCompare(a));
            
            const labels = dates.map(d => `${new Date(d).getMonth()+1}/${new Date(d).getDate()}`);
            const predData = dates.map(d => typeof history[d] === 'object' ? history[d].pred : history[d]);

            if (this.chart) this.chart.destroy();
            this.chart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [{
                        label: '予測数', data: predData, borderColor: '#ee7200',
                        backgroundColor: 'rgba(238, 114, 0, 0.1)', borderWidth: 3, fill: true, tension: 0.3
                    }]
                },
                options: { responsive: true, maintainAspectRatio: false }
            });
        }
    };

    // ==========================================
    // 【フェーズ1】KM参考値（表示専用）
    // 予測・実績・朝在庫の3点がそろった学習済みレコードだけを使い、
    // 需要律速の日は「正確な観測」、在庫律速の日は「下限」として
    // Kaplan-Meier型の平均から係数の参考値を出す。
    // ★この値は表示だけに使い、発注計算（Logic.calculate / recalcCoeff）には一切使わない（フェーズ2で切替予定）
    // ==========================================
    const KmStats = {
        // 【納品数対応 2026-12-06】実効の販売可能数。納品数が記録されていれば「朝在庫＋納品数」、
        // 無ければ従来の「朝在庫＋提案数」(available) を使う。分類はすべてこの値で行う
        effectiveAvailable(h) {
            const ms = parseFloat(h.morningStock);
            const dl = parseFloat(h.delivered);
            // 【B仕様 2026-12-16】差引上限が記録されていれば、朝在庫は上限までしか対象日に効かないものとして数える
            const cap = parseFloat(h.stockCap);
            const effStock = isNaN(cap) ? ms : Math.min(ms, cap);
            if (!isNaN(ms) && !isNaN(dl)) return effStock + dl;
            const av = parseFloat(h.available);
            return isNaN(av) ? NaN : av;
        },
        // 右側打ち切りデータの平均を Kaplan-Meier で推定（verify2.py の km_mean と同じ考え方。分布の形は仮定しない）
        // obs: [{ v: 比率, exact: 正確に観測できたか }]。exact=false は「需要はこの比率以上」という下限情報
        kmMean(obs) {
            if (!obs || obs.length === 0) return null;
            const round3 = (v) => Math.round(v * 1000) / 1000;
            const pts = [...new Set(obs.filter(o => o.exact).map(o => round3(o.v)))].sort((a, b) => a - b);
            let S = 1.0, prev = 0.0, mean = 0.0;
            pts.forEach(x => {
                mean += S * (x - prev);
                let n = 0, d = 0;
                obs.forEach(o => {
                    const rv = round3(o.v);
                    if (rv >= x) n++;
                    if (o.exact && rv === x) d++;
                });
                if (n > 0) S *= (1.0 - d / n);
                prev = x;
            });
            const mx = Math.max(...obs.map(o => o.v));
            if (mx > prev) mean += S * (mx - prev);
            return mean;
        },
        // 戻り値: { count, kmValue(0.8〜1.2クランプ済み), demandDays, mae, bias } / カテゴリが無ければ null
        compute(store, cat) {
            const catData = State.data.stores[store]?.categories[cat];
            if (!catData) return null;
            const history = catData.history || {};
            const currentCoeff = parseFloat(catData.learnedCoeff) || 1.0;
            const obs = [];
            let demandDays = 0, errSum = 0, biasSum = 0;
            Object.values(history).forEach(h => {
                if (!h || typeof h !== 'object' || !h.isLearned) return;
                if (typeof h.morningStock === 'undefined' && typeof h.available === 'undefined') return; // 3点データなし（旧記録・手動学習）は分類不能として除外
                const pred = parseFloat(h.pred); const act = parseFloat(h.actual); const avail = this.effectiveAvailable(h);
                if (isNaN(pred) || pred <= 0 || isNaN(act) || isNaN(avail)) return;
                const basePred = pred / currentCoeff; // 補正なしの基準予測
                if (!(basePred > 0)) return;
                if (act < avail) {
                    obs.push({ v: act / basePred, exact: true });   // 需要律速：実績＝需要（正確な観測）
                    demandDays++; errSum += Math.abs(act - pred); biasSum += (pred - act);
                } else {
                    obs.push({ v: avail / basePred, exact: false }); // 在庫律速：需要は販売可能数以上（下限のみ）
                }
            });
            if (obs.length === 0) return { count: 0, kmValue: null, demandDays: 0, mae: null, bias: null };
            const raw = this.kmMean(obs);
            return {
                count: obs.length,
                kmValue: raw === null ? null : Math.max(0.8, Math.min(1.2, raw)),
                demandDays: demandDays,
                mae: demandDays > 0 ? errSum / demandDays : null,
                bias: demandDays > 0 ? biasSum / demandDays : null
            };
        }
    };
    window.KmStats = KmStats;

    const UI = {
        init() {
            if (!this._listenersBound) { this.setupEventListeners(); this._listenersBound = true; }
            const safe = (fn) => { try { fn(); } catch(e) { console.error(e); } };
            safe(() => initializeDateAndTime());
            safe(() => this.renderStoreDatalist());
            if (State.data.currentCategory) {
                safe(() => {
                    document.getElementById('categoryName').value = State.data.currentCategory;
                    document.getElementById('learnCategorySelect').value = State.data.currentCategory;
                    this.updateFreshnessDisplay(State.data.currentCategory);
                    this.restoreCategoryInputs();
                });
            }
            safe(() => Weather.restoreStoreWeather());
            safe(() => Events.renderList());
            safe(() => { AIStatusDashboard.render(); AIOptimizer.checkAndRenderProposal(); });
        },

        setupEventListeners() {
            document.querySelectorAll('.tab-button').forEach(btn => {
                btn.addEventListener('click', (e) => this.switchTab(e.target.dataset.tab));
            });

            const storeSelect = document.getElementById('storeNameSelect');
            storeSelect.addEventListener('change', () => {
                if (storeSelect.value === '__NEW__') {
                    const newStore = prompt("新しい店舗名を入力してください");
                    if (newStore && newStore.trim() !== "") {
                        State.data.currentStore = newStore.trim(); State.ensureStore(State.data.currentStore); State.save();
                        this.renderStoreDatalist(); this.restoreCategoryInputs(); Weather.restoreStoreWeather();
                    } else storeSelect.value = State.data.currentStore || "";
                } else {
                    State.data.currentStore = storeSelect.value; State.save();
                    this.restoreCategoryInputs(); Weather.restoreStoreWeather();
                }
                Events.renderList(); Logic.calculate(false, false);
                AIStatusDashboard.render(); AIOptimizer.checkAndRenderProposal();
            });

            document.getElementById('categoryName').addEventListener('change', () => this.onCategoryChange('simulator'));
            document.getElementById('learnCategorySelect').addEventListener('change', () => this.onCategoryChange('learning'));

            ['avgSales', 'currentStock', 'maxSales', 'minSales', 'avgWaste', 'avgShortageRate', 'minDisplayQty', 'categoryCoeff', 'popRate'].forEach(id => {
                const el = document.getElementById(id);
                if(el) {
                    el.addEventListener('input', () => { 
                        State.updateInputData(); 
                        if(id === 'popRate') Logic.calcWeatherCoeff();
                        Logic.calculate(false, false);
                    });
                    if(el.type === 'number') el.addEventListener('focus', function() { this.select(); });
                }
            });

            ['mon','tue','wed','thu','fri','sat','sun'].forEach(d => {
                const el = document.getElementById('ratio_' + d);
                if (el) el.addEventListener('change', () => { State.updateInputData(); Logic.calculate(false, false); });
            });

            document.getElementById('targetDateInput').addEventListener('change', (e) => {
                const d = new Date(e.target.value);
                if(!isNaN(d)) document.getElementById('targetDay').value = ['sun','mon','tue','wed','thu','fri','sat'][d.getDay()]; 
                Logic.updateDateUI(); Weather.fetchWeather(); Logic.calculate(false, false);
            });
            
            ['targetDay', 'maxTemp', 'minTemp', 'customCoeff'].forEach(id => {
                document.getElementById(id).addEventListener('change', () => {
                    // 【第2弾 1-1】気温を手入力したら「気温データなし」状態を解除し、入力値で補正する
                    if (id === 'maxTemp' || id === 'minTemp') Weather.tempMissing = false;
                    Logic.calculate(false, false);
                });
            });

            document.getElementById('btn-weather-tmw').addEventListener('click', () => Weather.fetchWeather(1));
            document.getElementById('btn-weather-dat').addEventListener('click', () => Weather.fetchWeather(2));
            
            document.getElementById('prefecture').addEventListener('change', () => Weather.onPrefectureChange());
            document.getElementById('cityArea').addEventListener('change', () => { Weather.onCityAreaChange(); Weather.fetchWeather(); });

            document.getElementById('btn-calculate').addEventListener('click', () => {
                if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
                Logic.calculate(false, true); 
                document.getElementById('resultArea').scrollIntoView({ behavior: 'smooth', block: 'start' });
            });

            document.getElementById('btn-add-event').addEventListener('click', () => Events.add());
            document.getElementById('btn-learn').addEventListener('click', () => Logic.executeLearning());
            document.getElementById('btn-reset-learning').addEventListener('click', () => Logic.resetLearning());
            document.getElementById('btn-refresh-all').addEventListener('click', () => Logic.calculateAll());
            document.getElementById('btn-share-image').addEventListener('click', () => Logic.shareScreenshot());
            document.getElementById('learnDateSelect').addEventListener('change', () => this.onChangeLearnDate());
            document.getElementById('btn-export').addEventListener('click', () => this.exportBackup());
            document.getElementById('btn-import').addEventListener('click', () => this.importBackup());
            const copyLinkBtn = document.getElementById('btn-copy-link');
            if (copyLinkBtn) copyLinkBtn.addEventListener('click', () => window.ShareLink && window.ShareLink.copyCode());

            // 【第2弾 1-6】ファイル保存・ファイル復元のボタン
            const exportFileBtn = document.getElementById('btn-export-file');
            if (exportFileBtn) exportFileBtn.addEventListener('click', () => this.exportBackupFile());
            const importFileBtn = document.getElementById('btn-import-file');
            const backupFileInput = document.getElementById('backupFileInput');
            if (importFileBtn && backupFileInput) {
                importFileBtn.addEventListener('click', () => backupFileInput.click());
                backupFileInput.addEventListener('change', () => {
                    const f = backupFileInput.files && backupFileInput.files[0];
                    if (f) this.importBackupFile(f);
                    backupFileInput.value = '';
                });
            }

            document.getElementById('btn-force-update').addEventListener('click', async () => {
                try {
                    if ('serviceWorker' in navigator) {
                        const regs = await navigator.serviceWorker.getRegistrations();
                        for (let reg of regs) await reg.unregister();
                    }
                    if ('caches' in window) {
                        const keys = await caches.keys();
                        await Promise.all(keys.map(k => caches.delete(k)));
                    }
                    alert("アプリを更新します。"); window.location.reload(true);
                } catch (err) { alert("更新に失敗しました。"); }
            });
        },

        switchTab(tabId) {
            if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
            document.querySelectorAll('.tab-content, .tab-button').forEach(el => el.classList.remove('active'));
            document.getElementById('tab-' + tabId).classList.add('active');
            document.querySelector(`[data-tab="${tabId}"]`).classList.add('active');
            
            if (tabId === 'all') Logic.calculateAll();
            if (tabId === 'learning') {
                this.updateLearnHistoryUI();
                const store = State.data.currentStore; const cat = State.data.currentCategory;
                if (store && cat && State.data.stores[store]?.categories[cat]) {
                    ChartModule.render(State.data.stores[store].categories[cat].history || {});
                }
            }
            window.scrollTo(0,0);
        },

        updateLearnHistoryUI() {
            this.renderKmReference();
            const store = State.data.currentStore; const cat = State.data.currentCategory;
            const select = document.getElementById('learnDateSelect');
            if(!store || !cat || !select) return;
            
            const currentSelected = select.value; select.innerHTML = '';
            const history = State.data.stores[store]?.categories[cat]?.history || {};
            const dates = Object.keys(history).sort((a,b) => b.localeCompare(a));
            
            if(dates.length === 0) {
                select.appendChild(new Option("記録がありません", "manual"));
            } else {
                dates.forEach(d => {
                    let h = history[d]; let p = typeof h === 'object' ? h.pred : h;
                    let label = `${new Date(d).getMonth()+1}/${new Date(d).getDate()} (予測: ${p}個)`;
                    // 【フェーズ1】3点（予測・実績・朝在庫）と区分をラベルに追加表示する
                    if (h && typeof h === 'object') {
                        const act = parseFloat(h.actual);
                        if (h.isLearned && !isNaN(act)) label += ` / 実績: ${act}個`;
                        if (typeof h.morningStock !== 'undefined' && h.morningStock !== null && h.morningStock !== "") label += ` / 朝在庫: ${h.morningStock}個`;
                        if (typeof h.delivered !== 'undefined' && h.delivered !== null && h.delivered !== "") label += ` / 納品: ${h.delivered}個`;
                        if (h.isLearned && !isNaN(act)) {
                            const avail = KmStats.effectiveAvailable(h);
                            if (!isNaN(avail)) label += (act < avail) ? ' [需要律速]' : ' [在庫律速]';
                            else label += ' [分類不能]';
                        }
                    }
                    if (h.isLearned) label = `✅ [学習済] ${label}`;
                    select.appendChild(new Option(label, d));
                });
                select.appendChild(new Option("手動で入力する...", "manual"));
            }
            if (currentSelected && Array.from(select.options).some(o => o.value === currentSelected)) select.value = currentSelected;
            this.onChangeLearnDate();
        },

        // 【フェーズ1】KM参考値と、需要律速の日だけで計算した誤差を「AI学習補正」の近くに表示する（表示専用・発注には使わない）
        renderKmReference() {
            const coeffEl = document.getElementById('currentLearnedCoeffText');
            if (!coeffEl) return;
            let box = document.getElementById('kmReferenceBox');
            if (!box) {
                box = document.createElement('div');
                box.id = 'kmReferenceBox';
                box.style.cssText = 'margin-top:10px; font-size:0.85rem; color:var(--text-sub); line-height:1.6; text-align:center;';
                const host = coeffEl.closest('.form-group') || coeffEl.parentElement;
                if (host) host.appendChild(box); else return;
            }
            const store = State.data.currentStore; const cat = State.data.currentCategory;
            if (!store || !cat) { box.innerHTML = ''; return; }
            const stats = KmStats.compute(store, cat);
            if (!stats || stats.count === 0) {
                box.innerHTML = 'KM参考値：データ蓄積中（0/14件）<br>※予測・実績・朝在庫の3点記録がたまると表示されます';
                return;
            }
            let html = '';
            if (stats.count >= 14 && stats.kmValue !== null) html += `KM参考値：× ${stats.kmValue.toFixed(2)}（参考表示・発注には未使用）`;
            else html += `KM参考値：データ蓄積中（${stats.count}/14件）`;
            if (stats.demandDays > 0 && stats.mae !== null) {
                html += `<br>需要律速日の誤差：平均誤差 ${stats.mae.toFixed(1)}個 / バイアス ${stats.bias >= 0 ? '+' : ''}${stats.bias.toFixed(1)}個（予測−実績）`;
            } else {
                html += '<br>需要律速日の誤差：―（需要律速の記録なし）';
            }
            box.innerHTML = html;
        },

        onChangeLearnDate() {
            const store = State.data.currentStore; const cat = State.data.currentCategory;
            const select = document.getElementById('learnDateSelect');
            const pInput = document.getElementById('fbPredicted'); const aInput = document.getElementById('fbActual');
            const dInput = document.getElementById('fbDelivered');
            if(!store || !cat || !select) return;

            if(select.value === 'manual') {
                pInput.readOnly = false; pInput.value = ""; aInput.value = "";
                if (dInput) dInput.value = "";
            } else {
                const h = State.data.stores[store].categories[cat].history[select.value];
                pInput.readOnly = true; pInput.value = h.pred || h;
                aInput.value = h.isLearned ? h.actual : "";
                if (dInput) dInput.value = (h && typeof h === 'object' && typeof h.delivered !== 'undefined' && h.delivered !== null) ? h.delivered : "";
            }
        },

        onCategoryChange(source) {
            let cat = source === 'simulator' ? document.getElementById('categoryName').value : document.getElementById('learnCategorySelect').value;
            if (source === 'simulator') document.getElementById('learnCategorySelect').value = cat;
            else document.getElementById('categoryName').value = cat;
            
            if (cat === State.data.currentCategory) return;
            State.updateInputData(); State.data.currentCategory = cat; State.save();
            this.updateFreshnessDisplay(cat); this.restoreCategoryInputs(); 
            
            if (source === 'learning') {
                this.updateLearnHistoryUI();
                ChartModule.render(State.data.stores[State.data.currentStore]?.categories[cat]?.history || {});
            } else {
                Logic.calculate(false, false);
            }
            AIStatusDashboard.render(); AIOptimizer.checkAndRenderProposal();
        },

        renderStoreDatalist() {
            const select = document.getElementById('storeNameSelect');
            select.innerHTML = '<option value="" disabled>店舗を選択してください</option>';
            Object.keys(State.data.stores).filter(s => s.trim() !== "").forEach(s => {
                let opt = document.createElement('option'); opt.value = s; opt.text = s;
                if (s === State.data.currentStore) opt.selected = true;
                select.appendChild(opt);
            });
            select.appendChild(new Option('＋ 新規店舗を追加...', '__NEW__'));
            if (!State.data.currentStore) select.value = "";
        },

        updateFreshnessDisplay(cat) {
            const display = document.getElementById('freshnessDisplay'); const hiddenVal = document.getElementById('freshnessTime');
            const displayInputArea = document.getElementById('displayInputArea'); const stockLabel = document.getElementById('stockLabelText');
            
            if (stockLabel) {
                stockLabel.innerHTML = cat === "ロール" 
                    ? `現在庫 <span style="color: var(--seven-blue);">(1便納品前)</span>`
                    : `現在庫 <span style="color: var(--seven-red);">(2便納品前)</span>`;
            }

            switch(cat) {
                case "おにぎり": case "こだわりおにぎり": case "弁当": hiddenVal.value = "14"; display.value = "最適化ロジック (14H)"; displayInputArea.style.display = "block"; break;
                case "寿司": case "サンドイッチ": case "ロール": hiddenVal.value = "23"; display.value = "当日消化ロジック (23H)"; displayInputArea.style.display = "block"; break;
                case "調理麺": case "カップ麺": case "惣菜": case "サラダ": hiddenVal.value = "38"; display.value = "維持ロジック (38H)"; displayInputArea.style.display = "none"; break;
                case "チルド弁当": case "スパゲティパスタ": case "グラタンドリア": case "カップデリ": hiddenVal.value = "60"; display.value = "維持ロジック (60H)"; displayInputArea.style.display = "none"; break;
                default: hiddenVal.value = "0"; display.value = "分類を選択してください"; displayInputArea.style.display = "none";
            }
        },

        restoreCategoryInputs() {
            const store = State.data.currentStore; const cat = State.data.currentCategory;
            if (!store || !cat) return;
            
            let data = { avgSales: "50", currentStock: "15", maxSales: "65", minSales: "35", avgWaste: "3", avgShortageRate: "0", minDisplayQty: "0", categoryCoeff: "1.0", learnedCoeff: 1.0, ratios: {mon:"1.0", tue:"1.0", wed:"1.0", thu:"1.0", fri:"1.0", sat:"1.0", sun:"1.0"} };
            if (State.data.stores[store]?.categories[cat]) data = { ...data, ...State.data.stores[store].categories[cat] };

            ['avgSales', 'currentStock', 'maxSales', 'minSales', 'avgWaste', 'avgShortageRate', 'minDisplayQty'].forEach(id => {
                if(document.getElementById(id)) document.getElementById(id).value = data[id] || "";
            });
            
            if (document.getElementById('categoryCoeff')) document.getElementById('categoryCoeff').value = parseFloat(data.categoryCoeff).toFixed(1) || "1.0";
            if (document.getElementById('currentLearnedCoeffText')) document.getElementById('currentLearnedCoeffText').innerText = parseFloat(data.learnedCoeff).toFixed(2);

            Object.keys(data.ratios || {}).forEach(d => {
                let el = document.getElementById('ratio_' + d);
                if (el) el.value = parseFloat(data.ratios[d] || 1.0).toFixed(1);
            });
            Logic.updateDateUI();
            this.renderKmReference();
        },

        // 【#3修正】保存成功時に短く「保存しました」と表示する（トースト）
        showSaveIndicator() {
            let el = document.getElementById('saveIndicatorToast');
            if (!el) {
                el = document.createElement('div');
                el.id = 'saveIndicatorToast';
                el.style.cssText = 'position:fixed; bottom:24px; left:50%; transform:translateX(-50%); background:rgba(30,30,30,0.88); color:#fff; padding:10px 20px; border-radius:20px; font-size:0.95rem; font-weight:bold; z-index:10000; opacity:0; pointer-events:none; transition:opacity 0.3s;';
                document.body.appendChild(el);
            }
            el.innerText = '✓ 保存しました';
            el.style.opacity = '1';
            if (this._saveToastTimer) clearTimeout(this._saveToastTimer);
            this._saveToastTimer = setTimeout(() => { el.style.opacity = '0'; }, 1500);
        },
        // 【#3修正】保存失敗時に画面上部へ固定の警告バナーを出す（alert連発はしない）
        showSaveError() {
            let el = document.getElementById('saveErrorBanner');
            if (!el) {
                el = document.createElement('div');
                el.id = 'saveErrorBanner';
                el.style.cssText = 'position:fixed; top:0; left:0; right:0; background:#d32f2f; color:#fff; padding:14px 16px; font-size:1rem; font-weight:900; text-align:center; z-index:10001; box-shadow:0 2px 8px rgba(0,0,0,0.3);';
                el.innerText = '⚠️ データの保存に失敗しました。端末の空き容量不足の可能性があります。バックアップの書き出しをおすすめします。';
                document.body.appendChild(el);
            }
            el.style.display = 'block';
        },
        hideSaveError() {
            const el = document.getElementById('saveErrorBanner');
            if (el) el.style.display = 'none';
        },
        async exportBackup() {
            try {
                const code = await window.ShareLink.encode(State.data);
                document.getElementById('backupCode').value = code;
                try { await navigator.clipboard.writeText(code); alert(`コードを作成してコピーしました！（${code.length}文字）`); }
                catch(e) { alert(`コードを作成しました！（${code.length}文字）欄を長押ししてコピーしてください。`); }
            } catch(e) { alert("コードを作成できませんでした。"); }
        },
        // 【第2弾 1-6】バックアップを .json ファイルとして保存する
        exportBackupFile() {
            const blob = new Blob([JSON.stringify(State.data)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            const now = new Date();
            const ymd = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`;
            a.href = url; a.download = `order-simulator-backup-${ymd}.json`;
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            alert("バックアップファイルを保存しました！");
        },
        async importBackup() {
            const raw = document.getElementById('backupCode').value.trim();
            let parsed;
            try { parsed = await window.ShareLink.decode(raw); }
            catch(e1) {
                try { parsed = JSON.parse(decodeURIComponent(escape(atob(raw)))); }
                catch(e2) { alert("コードが正しくありません。全文コピーできているか確認してください。"); return; }
            }
            this.applyImportedData(parsed);
        },
        // 【第2弾 1-6】ファイルから読み込んで復元する
        importBackupFile(file) {
            const reader = new FileReader();
            reader.onload = () => {
                let parsed;
                try { parsed = JSON.parse(reader.result); }
                catch(e) { alert("ファイルを読み込めませんでした。JSON形式のバックアップファイルを選んでください。"); return; }
                this.applyImportedData(parsed);
            };
            reader.onerror = () => alert("ファイルの読み込みに失敗しました。");
            reader.readAsText(file);
        },
        // 【第2弾 1-6】復元の共通処理：構造検証 → 確認（店舗数・分類総数）→ 現在データの自動退避 → 適用
        applyImportedData(parsed) {
            const v = validateBackupData(parsed);
            if (!v.ok) { alert(`データを復元できません：${v.reason}`); return; }
            if (!confirm(`このデータを復元しますか？\n店舗数：${v.storeCount}／分類総数：${v.categoryCount}\n現在のデータは復元前に自動で退避されます。`)) return;
            try { localStorage.setItem('oms_unified_state_v2_before_import', JSON.stringify(State.data)); }
            catch(e) { console.error("復元前の退避に失敗しました", e); }
            State.data = parsed; State.save(); this.init(); alert("データを復元しました！");
        }
    };
    window.UI = UI; 

    const Weather = {
        // 【第2弾 1-1】直近の天気取得で気温が取れなかった場合に true。true の間は気温係数を 1.0（補正なし）で計算する
        tempMissing: false,
        restoreStoreWeather() {
            const store = State.data.currentStore; if (!store || !State.data.stores[store]) return;
            const pref = State.data.stores[store].prefecture; const city = State.data.stores[store].cityArea;
            document.getElementById('prefecture').value = pref;
            if (pref) this.fetchAreaList(pref, city);
        },
        onPrefectureChange() {
            const pref = document.getElementById('prefecture').value; const store = State.data.currentStore;
            if (!store) return; State.data.stores[store].prefecture = pref; State.data.stores[store].cityArea = ""; State.save();
            if (pref) this.fetchAreaList(pref, null);
        },
        onCityAreaChange() {
            const store = State.data.currentStore; if(!store) return;
            State.data.stores[store].cityArea = document.getElementById('cityArea').value; State.save();
        },
        async fetchAreaList(prefCode, targetCityCode) {
            try {
                const res = await fetch(`https://www.jma.go.jp/bosai/forecast/data/forecast/${prefCode}.json`);
                if (!res.ok) throw new Error("API Error");
                const data = await res.json();
                const areaSelect = document.getElementById('cityArea'); areaSelect.innerHTML = '';
                (data[0].timeSeries[0].areas || []).forEach(a => {
                    areaSelect.appendChild(new Option(a.area.name, a.area.code));
                });
                if (targetCityCode) areaSelect.value = targetCityCode;
            } catch(e) { 
                document.getElementById('cityArea').innerHTML = '<option value="">取得失敗</option>';
            }
        },
        async fetchWeather(offsetOrEvent) {
            let tDateStr = document.getElementById('targetDateInput').value;
            let btn = null;
            if (typeof offsetOrEvent === 'number') {
                const now = new Date(); const target = new Date(now); target.setDate(now.getDate() + offsetOrEvent);
                tDateStr = `${target.getFullYear()}-${String(target.getMonth()+1).padStart(2,'0')}-${String(target.getDate()).padStart(2,'0')}`;
                document.getElementById('targetDateInput').value = tDateStr;
                document.getElementById('targetDay').value = ['sun','mon','tue','wed','thu','fri','sat'][target.getDay()];
                Logic.updateDateUI();
                btn = offsetOrEvent === 1 ? document.getElementById('btn-weather-tmw') : document.getElementById('btn-weather-dat');
            }
            
            if (!tDateStr) return;
            
            const prefCode = document.getElementById('prefecture').value; 
            const areaCode = document.getElementById('cityArea').value;
            
            if (!prefCode || !areaCode) {
                if (typeof offsetOrEvent === 'number') {
                    alert("【エラー】\n天気を取得するには、画面上部の「エリア設定」で都道府県と地域を選択してください。");
                }
                return;
            }

            let originalText = "";
            if (btn) { originalText = btn.innerText; btn.innerText = "取得中..."; btn.disabled = true; }

            try {
                const res = await fetch(`https://www.jma.go.jp/bosai/forecast/data/forecast/${prefCode}.json`);
                if (!res.ok) throw new Error("Network response was not ok");
                const data = await res.json();

                // 【第2弾 1-1】指定エリアが予報データに無い場合は、別地域の天気で計算せず警告を出して止める
                // （エリア一覧の取得元である data[0].timeSeries[0].areas に存在するかで判定する）
                const primaryAreas = (data[0] && data[0].timeSeries && data[0].timeSeries[0] && data[0].timeSeries[0].areas) || [];
                const areaIdx = primaryAreas.findIndex(a => a.area && a.area.code === areaCode);
                if (areaIdx === -1) {
                    const disp = document.getElementById('weather-display');
                    if (disp) { disp.style.display = 'block'; disp.innerText = '⚠ 指定エリアの予報が取得できていません'; }
                    return;
                }
                
                let weatherText = "不明", pop = 0;
                let tMax = "", tMin = "";
                let shortTermTemps = [];

                for (let block of data) {
                    if (!block.timeSeries) continue;
                    for (let ts of block.timeSeries) {
                        // 【緊急修正 2026-12-04】気象庁データでは気温系列・週間予報のエリアコード体系が天気系列と異なる
                        // （例：愛知の気温は地点コード 名古屋51106／豊橋51331、週間は県コード230000）。
                        // 完全一致が無い系列は「系列が1件だけならそれ」「天気エリアと同じ並び順の地点」を対応付け、
                        // それでも対応付けられない系列だけを読み飛ばす（旧来の areas[0] 決め打ちより東部等で正確）。
                        let aData = ts.areas.find(a => a.area.code === areaCode)
                            || (ts.areas.length === 1 ? ts.areas[0] : ts.areas[areaIdx]);
                        if (!aData) continue;
                        
                        let idx = ts.timeDefines.findIndex(t => t.startsWith(tDateStr));
                        
                        if (idx !== -1 && aData.weathers && aData.weathers[idx] && weatherText === "不明") {
                            weatherText = aData.weathers[idx];
                        }
                        if (aData.pops) {
                            ts.timeDefines.forEach((t, i) => {
                                if (t.startsWith(tDateStr) && aData.pops[i]) {
                                    let p = parseInt(aData.pops[i].replace('%',''));
                                    if (!isNaN(p) && p > pop) pop = p;
                                }
                            });
                        }
                        
                        if (idx !== -1) {
                            if (aData.tempsMax && aData.tempsMax[idx] && aData.tempsMax[idx] !== "") { 
                                tMax = aData.tempsMax[idx]; 
                            }
                            if (aData.tempsMin && aData.tempsMin[idx] && aData.tempsMin[idx] !== "") { 
                                tMin = aData.tempsMin[idx]; 
                            }
                        }
                        
                        if (aData.temps) {
                            ts.timeDefines.forEach((t, i) => {
                                if (t.startsWith(tDateStr) && aData.temps[i] && aData.temps[i] !== "") {
                                    shortTermTemps.push(parseFloat(aData.temps[i]));
                                }
                            });
                        }
                    }
                }

                if (!tMax && !tMin && shortTermTemps.length > 0) {
                    if (shortTermTemps.length >= 2) {
                        tMin = Math.min(...shortTermTemps);
                        tMax = Math.max(...shortTermTemps);
                    } else if (shortTermTemps.length === 1) {
                        tMax = shortTermTemps[0];
                    }
                }

                if (tMin !== "") document.getElementById('minTemp').value = Math.round(parseFloat(tMin));
                if (tMax !== "") document.getElementById('maxTemp').value = Math.round(parseFloat(tMax));

                // 【第2弾 1-1】最高・最低のどちらかが取れなかったら「気温データなし」とし、気温係数を 1.0 で計算する
                // （従来は未取得のまま初期値25℃/15℃で補正が進んでいた経路を塞ぐ。手入力されたら change イベントで解除される）
                const tempsMissing = (tMax === "" || tMin === "");
                this.tempMissing = tempsMissing;

                document.getElementById('popRate').value = pop;

                let icon = '⛅';
                if (/大雨|豪雨|暴風|大雪/.test(weatherText)) icon='🌧️';
                else if (/雨|雪/.test(weatherText)) icon='🌦️';
                else if (/晴|曇/.test(weatherText)) icon='☀️';

                const disp = document.getElementById('weather-display'); disp.style.display = 'block';
                disp.innerText = `${icon} ${weatherText.replace(/　/g, ' ').substring(0,15)} / 降水確率: ${pop}%` + (tempsMissing ? ' / 気温データなし' : '');
                Logic.calcWeatherCoeff(); Logic.calculate(false, false);

            } catch (e) {
                console.error(e);
                // 【第2弾 1-1】取得失敗をコンソールだけでなく画面にも出す
                const disp = document.getElementById('weather-display');
                if (disp) { disp.style.display = 'block'; disp.innerText = '⚠ 天気の取得に失敗しました。通信環境を確認してください'; }
            } finally { 
                if (btn) { btn.innerText = originalText; btn.disabled = false; }
            }
        }
    };
    window.Weather = Weather; 

    const Logic = {
        calcWeatherCoeff() {
            const pop = parseFloat(document.getElementById('popRate').value) || 0;
            let coeff = 1.0;
            if (pop >= 80) coeff = 0.8; else if (pop >= 50) coeff = 0.9; else if (pop >= 30) coeff = 0.95;
            document.getElementById('weatherCoeff').value = coeff;
            document.getElementById('weatherCoeffDisplay').value = `× ${coeff}`;
        },
        updateDateUI() {
            const dateStr = document.getElementById('targetDateInput').value;
            const badge = document.getElementById('calendarBadge');
            const deadlineText = document.getElementById('orderDeadlineText');
            if(!dateStr) return;
            const dObj = new Date(dateStr);
            const orderObj = new Date(dObj); orderObj.setDate(orderObj.getDate() - 1); 
            deadlineText.innerText = `発注締切: ${orderObj.getMonth()+1}/${orderObj.getDate()} 午前11時`;
            const d = dObj.getDate();
            if (d === 15 || d === 25) { badge.innerText = `💰 年金/給料日 特需`; badge.style.display='inline-block'; }
            else if (d % 5 === 0 && d !== 31) { badge.innerText = `🚙 五十日(ごとおび)`; badge.style.display='inline-block'; }
            else badge.style.display='none';
        },
        getCalendarCoeff(dateStr) {
            if(!dateStr) return 1.0;
            const d = new Date(dateStr).getDate();
            if (d === 15 || d === 25) return 1.05; 
            if (d % 5 === 0 && d !== 31) return 1.03; 
            return 1.0;
        },
        getTempCoeff(dateStr, catVal, maxTemp, minTemp) {
            // 【第2弾 1-3】message に実際に通った分岐の内容を入れる（係数の数値計算は従来どおり一切変更なし）
            let coeff = 1.0, fixed = 0, msg = "";
            const currentMonth = new Date(dateStr || new Date()).getMonth() + 1; 
            
            if (catVal === "調理麺") {
                if (maxTemp >= 26) {
                    coeff = 1.0; fixed = (Math.min(35, Math.floor(maxTemp)) - 26) * 3;
                    let winterHalved = false;
                    if (currentMonth >= 10 || currentMonth <= 4) { fixed = Math.round(fixed * 0.5); winterHalved = true; }
                    msg = `最高気温${maxTemp}℃：調理麺に固定加算 +${fixed}個を適用` + (winterHalved ? '（冬季のため加算は半分に調整）' : '');
                } else if (maxTemp >= 20) {
                    coeff = 1.0 + ((maxTemp - 20) * 0.02);
                    msg = `最高気温${maxTemp}℃：調理麺の気温補正を適用`;
                } else if (maxTemp < 10 && (currentMonth < 11 && currentMonth > 2)) {
                    coeff = 1.0 - 0.10 - ((10 - maxTemp) * 0.04);
                    msg = `最高気温${maxTemp}℃：調理麺の気温補正を適用（低温で需要減）`;
                } else {
                    msg = `最高気温${maxTemp}℃：調理麺の気温補正なし`;
                }
            } else if (["サラダ", "カップデリ"].includes(catVal)) {
                if (maxTemp > 25) {
                    coeff = 1.0 + ((maxTemp - 25) * 0.03);
                    msg = `最高気温${maxTemp}℃：${catVal}の気温補正を適用`;
                } else {
                    msg = `最高気温${maxTemp}℃：${catVal}の気温補正なし`;
                }
            } else if (["カップ麺", "グラタンドリア", "チルド弁当"].includes(catVal)) {
                const parts = [];
                if (minTemp < 10) { coeff = 1.0 + ((10 - minTemp) * 0.03); parts.push(`最低気温${minTemp}℃で上方補正`); }
                if (maxTemp > 25) { coeff -= ((maxTemp - 25) * 0.02); parts.push(`最高気温${maxTemp}℃で下方補正`); }
                msg = parts.length ? `${catVal}：${parts.join('・')}を適用` : `${catVal}：気温補正なし`;
            }
            const finalCoeff = Math.max(0.3, Math.min(2.5, coeff));
            if (msg && finalCoeff !== 1.0) msg += `（気温係数 ×${finalCoeff.toFixed(2)}）`;
            return { coeff: finalCoeff, fixedBoost: fixed, message: msg };
        },
        // 【第2弾 1-2】矛盾した入力の警告文を返す純関数（計算は止めない・表示専用）
        checkInputWarnings(values, learnedCount) {
            const warnings = [];
            const labels = { avgSales: '平均販売数', currentStock: '現在庫', maxSales: '上限販売数', minSales: '下限販売数', avgWaste: '平均廃棄数', avgShortageRate: '平均欠品率', minDisplayQty: '最低陳列数', maxTemp: '最高気温', minTemp: '最低気温', popRate: '降水確率' };
            const num = (id) => { const v = parseFloat(values ? values[id] : ''); return isNaN(v) ? null : v; };
            const maxS = num('maxSales'), minS = num('minSales');
            if (maxS !== null && minS !== null && maxS < minS) warnings.push('上限販売数が下限販売数を下回っています');
            Object.keys(labels).forEach(id => { const v = num(id); if (v !== null && v < 0) warnings.push(`${labels[id]}に負数が入力されています`); });
            if (num('avgSales') === 0 && learnedCount > 0) warnings.push('平均販売数が0ですが、学習済みの履歴があります');
            return warnings;
        },
        getEventCoeff(dateStr, catVal, store) {
            let coeff = 1.0; let msgs = [];
            if(State.data.stores[store]?.events) {
                State.data.stores[store].events.forEach(e => {
                    if(e.date === dateStr && (e.category === "ALL" || e.category === catVal)) {
                        coeff *= e.coeff; msgs.push(`🎁 イベント: ${e.name}`);
                    }
                });
            }
            return { coeff, msg: msgs.join(" / ") };
        },
        resetLearning() {
            const store = document.getElementById('storeNameSelect').value; const cat = State.data.currentCategory;
            if (!store || store === "__NEW__" || !cat) return;
            if (!confirm(`【${cat}】のAI学習データをリセットしますか？`)) return;
            if (State.data.stores[store]?.categories[cat]) {
                State.data.stores[store].categories[cat].learnedCoeff = 1.0;
                State.data.stores[store].categories[cat].history = {}; State.save();
                document.getElementById('currentLearnedCoeffText').innerText = "1.00";
                ChartModule.render({}); UI.updateLearnHistoryUI(); UI.restoreCategoryInputs(); this.calculate(false, false);
                AIStatusDashboard.render(); AIOptimizer.checkAndRenderProposal();
            }
        },
        executeLearning() {
            const actStr = document.getElementById('fbActual').value.trim();
            const pred = parseFloat(document.getElementById('fbPredicted').value);
            const store = document.getElementById('storeNameSelect').value; const cat = State.data.currentCategory;
            const targetDateStr = document.getElementById('learnDateSelect').value;
            if (!store || store === "__NEW__" || !cat) return;

            if (targetDateStr !== 'manual' && actStr === "") {
                 const histItem = State.data.stores[store].categories[cat].history[targetDateStr];
                 if (histItem?.isLearned && confirm("学習を解除しますか？")) {
                     histItem.isLearned = false; histItem.actual = ""; delete histItem.delivered;
                     this.recalcCoeff(store, cat); State.save();
                     document.getElementById('currentLearnedCoeffText').innerText = State.data.stores[store].categories[cat].learnedCoeff.toFixed(2);
                     this.calculate(false, false); ChartModule.render(State.data.stores[store].categories[cat].history || {});
                     UI.updateLearnHistoryUI(); AIStatusDashboard.render(); AIOptimizer.checkAndRenderProposal();
                     return;
                 }
                 return;
            }

            const act = parseFloat(actStr);
            if (isNaN(act) || !pred || pred <= 0) return alert("予測数と実際の販売数を入力してください。");

            if (targetDateStr !== 'manual') {
                // 【納品数対応 2026-12-06・必須化】履歴と紐づく学習では納品数の入力を必須とする。
                // 分類は「朝在庫＋納品数」で行う（発注計算自体は変えない）
                const dEl = document.getElementById('fbDelivered');
                const dVal = dEl ? parseFloat(dEl.value) : NaN;
                if (isNaN(dVal) || dVal < 0) return alert("実際の納品数を入力してください。");
                const histItem = State.data.stores[store].categories[cat].history[targetDateStr];
                if (typeof histItem === 'object') {
                    histItem.isLearned = true; histItem.actual = act; histItem.delivered = dVal;
                }
                else State.data.stores[store].categories[cat].history[targetDateStr] = { pred: histItem, actual: act, isLearned: true };
                this.recalcCoeff(store, cat);
            } else {
                let currentL = State.data.stores[store].categories[cat].learnedCoeff || 1.0;
                State.data.stores[store].categories[cat].learnedCoeff = Math.max(0.8, Math.min(1.2, currentL + (((act/pred) - 1.0) * 0.3)));
            }
            State.save();
            document.getElementById('currentLearnedCoeffText').innerText = State.data.stores[store].categories[cat].learnedCoeff.toFixed(2);
            document.getElementById('learnSuccessMsg').style.display = 'block'; setTimeout(() => document.getElementById('learnSuccessMsg').style.display='none', 3000);
            this.calculate(false, false); ChartModule.render(State.data.stores[store].categories[cat].history || {});
            UI.onChangeLearnDate(); UI.updateLearnHistoryUI(); AIStatusDashboard.render(); AIOptimizer.checkAndRenderProposal();
        },
        recalcCoeff(store, cat) {
            let coeff = 1.0; const history = State.data.stores[store].categories[cat].history || {};
            Object.values(history).forEach(h => {
                if (h?.isLearned) {
                    const act = parseFloat(h.actual); const pred = parseFloat(h.pred);
                    if (!isNaN(act) && pred > 0) coeff = Math.max(0.8, Math.min(1.2, coeff + (((act/pred) - 1.0) * 0.3)));
                }
            });
            State.data.stores[store].categories[cat].learnedCoeff = coeff;
        },
        calculate(silent = false, saveHist = false) {
            const store = document.getElementById('storeNameSelect').value; 
            const cat = document.getElementById('categoryName').value;
            const fHours = parseFloat(document.getElementById('freshnessTime').value);
            const dateStr = document.getElementById('targetDateInput').value;
            
            if (!store || store === "__NEW__" || !cat || fHours === 0) { document.getElementById('resultArea').style.display = 'none'; return false; }

            const avgSales = parseFloat(document.getElementById('avgSales').value) || 0;
            const currentStock = parseInt(document.getElementById('currentStock').value) || 0;
            const minQty = (fHours<=24) ? (parseFloat(document.getElementById('minDisplayQty').value) || 0) : 0;
            const waste = parseFloat(document.getElementById('avgWaste').value) || 0;
            const shortage = Math.min(parseFloat(document.getElementById('avgShortageRate').value) || 0, 90);
            
            const dayR = parseFloat(document.getElementById('ratio_' + document.getElementById('targetDay').value).value) || 1.0;
            const weathR = parseFloat(document.getElementById('weatherCoeff').value) || 1.0;
            const calR = this.getCalendarCoeff(dateStr);
            const customR = parseFloat(document.getElementById('customCoeff').value) || 1.0;
            const catR = parseFloat(document.getElementById('categoryCoeff').value) || 1.0;
            const maxT = parseFloat(document.getElementById('maxTemp').value) || 25;
            const minT = parseFloat(document.getElementById('minTemp').value) || 15;
            
            let learnedCount = 0;
            if (State.data.stores[store]?.categories[cat]?.history) {
                Object.values(State.data.stores[store].categories[cat].history).forEach(h => { if (h?.isLearned) learnedCount++; });
            }
            
            const baseLearnR = State.data.stores[store]?.categories[cat]?.learnedCoeff || 1.0;
            const learnR = (learnedCount >= 7) ? baseLearnR : 1.0;
            const evInfo = this.getEventCoeff(dateStr, cat, store);
            const trendInfo = TrendEngine.getTrendCoeff(store, cat);

            let shortR = 1.0, diffShort = 0;
            if (shortage > 0) {
                // 【#5修正】旧区分式は20%で×1.04・21%で×1.034と逆転していたため、単調非減少な1本の式に置換。
                // 0<欠品率<=5%は旧来どおり×1.01、5%超は0.2%/ptで増え、20%で上限×1.04に達して頭打ち（補正を強める変更ではない）
                shortR = 1.0 + Math.min(0.04, Math.max(0.01, shortage * 0.002));
                diffShort = shortage > 20 ? shortage - 20 : (shortage > 5 ? shortage * 0.5 : shortage);
            }
            
            // 【第2弾 1-1】気温データが取得できなかった場合は、初期値（25℃/15℃）で補正せず気温係数1.0で計算する
            const tInfo = Weather.tempMissing
                ? { coeff: 1.0, fixedBoost: 0, message: '気温データなしのため、気温補正なし（×1.00）で計算しました' }
                : this.getTempCoeff(dateStr, cat, maxT, minT);
            const maxS = parseFloat(document.getElementById('maxSales').value) || 0;
            const minS = parseFloat(document.getElementById('minSales').value) || 0;
            const stdDev = (Math.max(maxS, minS) - Math.min(maxS, minS)) / 4 * shortR;
            
            let multiplier = dayR * weathR * calR * customR * catR * tInfo.coeff * learnR * evInfo.coeff * trendInfo.coeff;
            let finalDemandRaw = (avgSales * shortR * multiplier) + tInfo.fixedBoost;
            
            let safetyFactor = fHours <= 14 ? 0.84 : (fHours <= 24 ? 1.28 : 1.645);
            if (learnedCount >= 7) safetyFactor *= 0.7; 

            const extraDays = fHours===60 ? 0.5 : (fHours===38 ? 0.2 : 0);
            const safetyStock = safetyFactor * stdDev * Math.sqrt(1 + extraDays);
            const appliedBuffer = Math.max(minQty, (finalDemandRaw * extraDays) + safetyStock);
            
            // 【B仕様 2026-12-16】鮮度24H以下（おにぎり・こだわりおにぎり・サンドイッチ等）は
            // 朝在庫が対象日（翌日以降）にほぼ残らないため、差引に上限（予測の2割）を付けて
            // 提案数が朝在庫の振れに引っ張られないようにする。
            // 鮮度24H超は在庫が対象日に効くため従来どおり1:1で差し引く
            const stockCap = fHours <= 24 ? finalDemandRaw * 0.2 : Infinity;
            const stockDeduction = Math.min(currentStock, stockCap);
            let rawOrder = Math.max(0, Math.ceil((finalDemandRaw + appliedBuffer) - stockDeduction));
            let finalOrder = Math.max(0, Math.ceil(rawOrder - (waste * Math.max(0.2, 1 - (diffShort/10)))));
            
            if (fHours > 24) {
                let limit = Math.max(0, Math.floor((finalDemandRaw * (fHours/24)) - currentStock));
                if (finalOrder > limit) finalOrder = limit;
            }

            if(!silent) this.renderUI(cat, finalDemandRaw, finalOrder, dayR, weathR, tInfo, evInfo, trendInfo, learnedCount, learnR);
            if(saveHist) State.saveHistory(dateStr, Math.ceil(finalDemandRaw), currentStock, finalOrder, stockCap);
            return { cat: cat, pred: Math.ceil(finalDemandRaw), order: finalOrder };
        },

        renderUI(cat, predRaw, order, day, weather, temp, evInfo, trendInfo, learnedCount, learn) {
            document.getElementById('resCategory').innerText = cat;
            document.getElementById('resDayRatio').innerText = day.toFixed(2);
            document.getElementById('resMultipliers').innerText = `[天候${weather.toFixed(2)} / 気温${temp.coeff.toFixed(2)} / 学習${learn.toFixed(2)}]`;
            
            const evMsgEl = document.getElementById('resEventMessage');
            if (evInfo.msg) { evMsgEl.innerText = evInfo.msg; evMsgEl.style.display = 'block'; } else evMsgEl.style.display = 'none';
            
            const learnMsgEl = document.getElementById('resLearningMessage');
            if (learnedCount >= 7 && learn !== 1.0) { learnMsgEl.innerText = `🧠 AI学習補正 (×${learn.toFixed(2)}) 適用`; learnMsgEl.style.display = 'block'; }
            else { learnMsgEl.style.display = 'none'; }

            document.getElementById('resTempMessage').innerText = temp.message;

            // 【第2弾 1-2】矛盾した入力への警告（該当時のみ表示・計算は止めない）
            const warnEl = document.getElementById('resInputWarning');
            if (warnEl) {
                const inputVals = {};
                ['avgSales','currentStock','maxSales','minSales','avgWaste','avgShortageRate','minDisplayQty','maxTemp','minTemp','popRate'].forEach(id => {
                    const el = document.getElementById(id);
                    if (el) inputVals[id] = el.value;
                });
                const warnings = this.checkInputWarnings(inputVals, learnedCount);
                if (warnings.length > 0) { warnEl.innerText = warnings.map(w => `⚠ ${w}`).join('\n'); warnEl.style.display = 'block'; }
                else { warnEl.innerText = ''; warnEl.style.display = 'none'; }
            }

            document.getElementById('resAdjSales').innerText = Math.ceil(predRaw);
            document.getElementById('resOrderQty').innerText = order;
            
            document.getElementById('stickyAdjSales').innerText = Math.ceil(predRaw);
            document.getElementById('stickyOrderQty').innerText = order;
            
            document.getElementById('resultArea').style.display = 'block';
            document.getElementById('stickyResultBar').classList.add('show');
        },
        
        calculateAll() {
            const store = State.data.currentStore; if(!store || !State.data.stores[store]) return;
            const cats = Object.keys(State.data.stores[store].categories);
            const originalCategory = State.data.currentCategory;
            let results = [];
            cats.forEach(c => {
                document.getElementById('categoryName').value = c; UI.onCategoryChange('simulator');
                let res = this.calculate(true, true); if(res) results.push(res);
            });
            if (originalCategory) { document.getElementById('categoryName').value = originalCategory; UI.onCategoryChange('simulator'); }

            const container = document.getElementById('allResultsContainer');
            let html = `<div style="font-size: 1.2rem; font-weight: bold; margin-bottom: 16px;">${escapeHtml(store)}</div>`;
            results.forEach(r => {
                html += `
                    <div style="background:#f2f2f7; padding:16px; border-radius:8px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
                        <div style="font-weight:bold; font-size:1.1rem;">${escapeHtml(r.cat)}</div>
                        <div style="text-align:right;">
                            <div style="font-size:0.9rem; color:var(--text-sub);">予測: ${r.pred}</div>
                            <div style="font-size:1.4rem; font-weight:bold; color:var(--seven-red);">発注: ${r.order} <span style="font-size:0.9rem;">個</span></div>
                        </div>
                    </div>`;
            });
            container.innerHTML = html;
        },
        async shareScreenshot() {
            const target = document.getElementById('allResultsContainer');
            if (!target) return;
            
            const btn = document.getElementById('btn-share-image');
            const originalText = btn.innerText;
            btn.innerText = "画像を作成中...";
            
            try {
                await new Promise(r => setTimeout(r, 200));
                const canvas = await html2canvas(target, { scale: 2, backgroundColor: "#ffffff" });
                
                canvas.toBlob(async (blob) => {
                    const file = new File([blob], `発注目安.png`, { type: "image/png" });
                    
                    try {
                        if (navigator.canShare && navigator.canShare({ files: [file] })) {
                            await navigator.share({ files: [file] });
                        } else {
                            throw new Error("Share API is restricted");
                        }
                    } catch (shareErr) {
                        const imgUrl = canvas.toDataURL("image/png");
                        const overlay = document.createElement('div');
                        overlay.style.position = 'fixed';
                        overlay.style.top = '0'; overlay.style.left = '0';
                        overlay.style.width = '100vw'; overlay.style.height = '100vh';
                        overlay.style.backgroundColor = 'rgba(0,0,0,0.85)';
                        overlay.style.zIndex = '9999';
                        overlay.style.display = 'flex';
                        overlay.style.flexDirection = 'column';
                        overlay.style.justifyContent = 'center';
                        overlay.style.alignItems = 'center';
                        
                        const msg = document.createElement('div');
                        msg.innerText = "画像を長押しして「LINEで共有」または「写真に追加」を選んでください";
                        msg.style.color = '#fff';
                        msg.style.fontWeight = 'bold';
                        msg.style.marginBottom = '20px';
                        msg.style.fontSize = '1.1rem';
                        msg.style.textAlign = 'center';
                        msg.style.padding = '0 20px';
                        
                        const img = document.createElement('img');
                        img.src = imgUrl;
                        img.style.maxWidth = '90%';
                        img.style.maxHeight = '70%';
                        img.style.borderRadius = '8px';
                        img.style.boxShadow = '0 4px 16px rgba(0,0,0,0.5)';
                        
                        const closeBtn = document.createElement('button');
                        closeBtn.innerText = "閉じる";
                        closeBtn.style.marginTop = '24px';
                        closeBtn.style.padding = '14px 40px';
                        closeBtn.style.fontSize = '1.2rem';
                        closeBtn.style.fontWeight = 'bold';
                        closeBtn.style.borderRadius = '8px';
                        closeBtn.style.border = 'none';
                        closeBtn.style.backgroundColor = '#ee7200';
                        closeBtn.style.color = '#fff';
                        closeBtn.onclick = () => document.body.removeChild(overlay);
                        
                        overlay.appendChild(msg);
                        overlay.appendChild(img);
                        overlay.appendChild(closeBtn);
                        document.body.appendChild(overlay);
                    }
                    btn.innerText = originalText;
                }, "image/png");
            } catch (err) {
                alert("画像生成に失敗しました");
                btn.innerText = originalText;
            }
        }
    };

    // 【試作】共有リンク：データを圧縮してURLに埋め込む。開くだけで復元確認が出る

    // ===== クラウド同期（Cloudflare Workers + KV）=====
    const CloudSync = {
        settingsKey: 'oms_sync_settings',
        metaKey: 'oms_sync_meta',
        timer: null,
        lastPushedJson: '',
        applyingRemote: false,
        settings() {
            try { return JSON.parse(localStorage.getItem(this.settingsKey)) || {}; }
            catch(e) { return {}; }
        },
        configured() {
            const st = this.settings();
            return !!(st.url && st.pass);
        },
        meta() {
            try { return JSON.parse(localStorage.getItem(this.metaKey)) || {}; }
            catch(e) { return {}; }
        },
        setMeta(m) { localStorage.setItem(this.metaKey, JSON.stringify(m)); },
        setStatus(msg) {
            const el = document.getElementById('syncStatus');
            if (el) el.textContent = msg;
        },
        fmtTime(ts) {
            const d = new Date(ts);
            return `${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
        },
        async request(method, body) {
            const st = this.settings();
            const res = await fetch(st.url, {
                method,
                headers: { 'Content-Type': 'application/json', 'X-Passphrase': st.pass },
                body: body ? JSON.stringify(body) : undefined
            });
            return res;
        },
        schedulePush() {
            if (!this.configured() || this.applyingRemote) return;
            clearTimeout(this.timer);
            this.timer = setTimeout(() => this.push(), 3000);
        },
        isEmptyData(data) {
            if (!data || !data.stores) return true;
            return !Object.values(data.stores).some(store =>
                Object.values(store.categories || {}).some(cat =>
                    cat.history && Object.keys(cat.history).length > 0));
        },
        async push() {
            if (!this.configured()) return;
            if (this.isEmptyData(State.data)) return;
            const json = JSON.stringify(State.data);
            if (json === this.lastPushedJson) return;
            const st = this.settings();
            const payload = { data: State.data, updatedAt: Date.now(), updatedBy: st.name || '名無し' };
            try {
                const res = await this.request('PUT', payload);
                if (res.status === 409) {
                    const remote = await res.json();
                    this.applyRemote(remote);
                    this.setStatus(`他の端末の更新（${remote.updatedBy}・${this.fmtTime(remote.updatedAt)}）を取り込みました`);
                    return;
                }
                if (!res.ok) throw new Error('HTTP ' + res.status);
                this.lastPushedJson = json;
                this.setMeta({ updatedAt: payload.updatedAt });
                this.setStatus(`同期済み（${this.fmtTime(payload.updatedAt)}に送信）`);
            } catch(e) {
                this.setStatus('同期に失敗しました。通信環境を確認してください（データは端末内に保存されています）');
            }
        },
        applyRemote(remote) {
            this.applyingRemote = true;
            State.data = remote.data;
            try { localStorage.setItem('oms_unified_state_v2', JSON.stringify(State.data)); } catch(e) {}
            this.lastPushedJson = JSON.stringify(State.data);
            this.setMeta({ updatedAt: remote.updatedAt });
            UI.init();
            this.applyingRemote = false;
        },
        async pull() {
            if (!this.configured()) { this.setStatus('未設定です'); return; }
            try {
                const res = await this.request('GET');
                if (res.status === 404) {
                    this.setStatus('サーバーにまだデータがありません。この端末のデータを送信します');
                    this.lastPushedJson = '';
                    await this.push();
                    return;
                }
                if (res.status === 401) { this.setStatus('合言葉が違います'); return; }
                if (!res.ok) throw new Error('HTTP ' + res.status);
                const remote = await res.json();
                const localUpdated = this.meta().updatedAt || 0;
                if (remote.updatedAt > localUpdated || this.isEmptyData(State.data)) {
                    this.applyRemote(remote);
                    this.setStatus(`最新データを取り込みました（${remote.updatedBy}・${this.fmtTime(remote.updatedAt)}更新）`);
                } else {
                    this.setStatus(`同期済み（最新：${remote.updatedBy}・${this.fmtTime(remote.updatedAt)}更新）`);
                    this.lastPushedJson = JSON.stringify(State.data);
                }
            } catch(e) {
                this.setStatus('サーバーに接続できません（端末内データで動作中）');
            }
        },
        init() {
            const st = this.settings();
            const urlEl = document.getElementById('syncUrl');
            const passEl = document.getElementById('syncPass');
            const nameEl = document.getElementById('syncName');
            if (urlEl) urlEl.value = st.url || '';
            if (passEl) passEl.value = st.pass || '';
            if (nameEl) nameEl.value = st.name || '';
            const btn = document.getElementById('btn-sync-save');
            if (btn) btn.addEventListener('click', async () => {
                localStorage.setItem(this.settingsKey, JSON.stringify({
                    url: urlEl.value.trim(), pass: passEl.value, name: nameEl.value.trim()
                }));
                this.lastPushedJson = '';
                await this.pull();
            });
            const copyBtn = document.getElementById('btn-copy-worker');
            if (copyBtn) copyBtn.addEventListener('click', async () => {
                const ta = document.getElementById('workerCodeText');
                try { await navigator.clipboard.writeText(ta.value); copyBtn.textContent = 'コピーしました'; }
                catch(e) { ta.select(); document.execCommand('copy'); copyBtn.textContent = 'コピーしました'; }
                setTimeout(() => copyBtn.textContent = 'サーバー用コードをコピー', 2000);
            });
            if (this.configured()) this.pull();
            else this.setStatus('未設定です');
        }
    };
    window.CloudSync = CloudSync;

    const ShareLink = {
        // 履歴を列形式に詰め替えてコードを短くする（全履歴でも約6千文字）
        pack(data) {
            const copy = JSON.parse(JSON.stringify(data));
            Object.values(copy.stores || {}).forEach(st => {
                Object.values(st.categories || {}).forEach(c => {
                    const h = c.history;
                    if (!h || typeof h !== 'object' || Array.isArray(h)) return;
                    const dates = Object.keys(h).sort();
                    const col = (f) => dates.map(k => (f in h[k]) ? h[k][f] : null);
                    const packed = {
                        d: dates,
                        p: col('pred'),
                        a: col('actual'),
                        l: dates.map(k => h[k].isLearned ? 1 : 0)
                    };
                    const m = col('morningStock'), v = col('available'), e = col('delivered');
                    if (m.some(x => x !== null)) packed.m = m;
                    if (v.some(x => x !== null)) packed.v = v;
                    if (e.some(x => x !== null)) packed.e = e;
                    c.history = packed;
                });
            });
            return { v: 2, d: copy };
        },
        unpack(wrapped) {
            const data = wrapped.d;
            Object.values(data.stores || {}).forEach(st => {
                Object.values(st.categories || {}).forEach(c => {
                    const h = c.history;
                    if (!h || !Array.isArray(h.d)) return;
                    const restored = {};
                    h.d.forEach((dateStr, i) => {
                        const prev = new Date(dateStr + 'T00:00:00');
                        prev.setDate(prev.getDate() - 1);
                        const od = prev.getFullYear() + '-' + String(prev.getMonth()+1).padStart(2,'0') + '-' + String(prev.getDate()).padStart(2,'0');
                        const rec = { pred: h.p[i], orderDate: od, isLearned: !!h.l[i], actual: h.a[i] };
                        if (h.m && h.m[i] !== null) rec.morningStock = h.m[i];
                        if (h.v && h.v[i] !== null) rec.available = h.v[i];
                        if (h.e && h.e[i] !== null) rec.delivered = h.e[i];
                        restored[dateStr] = rec;
                    });
                    c.history = restored;
                });
            });
            return data;
        },
        async encode(data) {
            const json = JSON.stringify(this.pack(data));
            const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));
            const buf = new Uint8Array(await new Response(stream).arrayBuffer());
            let bin = '';
            for (let i = 0; i < buf.length; i += 0x8000) {
                bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
            }
            return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        },
        async decode(code) {
            const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
            const bin = atob(b64);
            const buf = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
            const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
            const text = await new Response(stream).text();
            const parsed = JSON.parse(text);
            return (parsed && parsed.v === 2) ? this.unpack(parsed) : parsed;
        },
        trimHistory(data, days) {
            const copy = JSON.parse(JSON.stringify(data));
            Object.values(copy.stores || {}).forEach(st => {
                Object.values(st.categories || {}).forEach(c => {
                    if (c.history && typeof c.history === 'object' && !Array.isArray(c.history)) {
                        const keys = Object.keys(c.history).sort().slice(-days);
                        const trimmed = {};
                        keys.forEach(k => trimmed[k] = c.history[k]);
                        c.history = trimmed;
                    }
                });
            });
            return copy;
        },
        async buildUrl() {
            let code = await this.encode(State.data);
            if (code.length > 9500) code = await this.encode(this.trimHistory(State.data, 56));
            if (code.length > 9500) code = await this.encode(this.trimHistory(State.data, 28));
            return location.origin + location.pathname + '#d=' + code;
        },
        async copyCode() {
            try {
                const code = await this.encode(State.data);
                await navigator.clipboard.writeText(code);
                alert(`共有コードをコピーしました（${code.length.toLocaleString()}文字）
LINEなどに貼って送ってください。受け取った人は設定タブの復元欄に貼り付けます。`);
            } catch(e) {
                alert("共有コードの作成に失敗しました。");
            }
        },
        async importFromHash() {
            if (!location.hash.startsWith('#d=')) return;
            const code = location.hash.slice(3);
            history.replaceState(null, '', location.pathname + location.search);
            try {
                const parsed = await this.decode(code);
                UI.applyImportedData(parsed);
            } catch(e) {
                alert("共有リンクのデータを読み取れませんでした。リンクが途中で切れている可能性があります。");
            }
        }
    };
    window.ShareLink = ShareLink;

    State.load(); UI.init();
    CloudSync.init();
    ShareLink.importFromHash();

    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(()=>{}));
    }
});
9
