<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>発注simulator PRO</title>
    <link rel="manifest" href="manifest.json">
    <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>
    
    <style>
        :root {
            --seven-red: #ee7200;
            --seven-green: #149c40;
            --seven-blue: #00a1e9;
            --bg-color: #f2f2f7; /* iOS標準のシステム背景色に近い色 */
            --card-bg: #ffffff;
            --text-main: #1c1c1e;
            --text-sub: #8e8e93;
            --border: #d1d1d6;
            --focus-ring: rgba(0, 161, 233, 0.2);
        }

        * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif; }

        body {
            background-color: var(--bg-color); color: var(--text-main);
            margin: 0; padding: 0; padding-bottom: 120px;
            -webkit-text-size-adjust: 100%;
        }

        /* ヘッダー: iOSのナビゲーションバー風にすっきり洗練 */
        .sticky-top-area {
            position: sticky; top: 0; z-index: 100;
            background-color: rgba(242, 242, 247, 0.9);
            backdrop-filter: blur(10px);
            -webkit-backdrop-filter: blur(10px);
            border-bottom: 1px solid var(--border);
            padding-bottom: 8px;
        }

        .header {
            padding: 16px 16px 12px;
            text-align: center;
            font-size: 1.3rem;
            font-weight: 900;
            color: var(--seven-green);
            letter-spacing: 0.5px;
        }
        .header span {
            background-color: var(--seven-red); color: white;
            font-size: 0.85rem; padding: 2px 6px; border-radius: 6px;
            margin-left: 6px; vertical-align: text-bottom;
        }

        /* タブ: セグメントコントロール風デザイン */
        .tabs {
            display: flex; background: #e5e5ea; padding: 4px;
            border-radius: 10px; margin: 0 16px;
        }
        .tab-button {
            flex: 1; text-align: center; padding: 10px 4px; font-size: 0.95rem; font-weight: bold;
            color: var(--text-sub); border-radius: 8px; cursor: pointer; transition: all 0.2s ease;
        }
        .tab-button.active { 
            background: var(--card-bg); color: var(--text-main); 
            box-shadow: 0 2px 4px rgba(0,0,0,0.06); 
        }
        .tab-content { display: none; animation: fadeIn 0.3s ease; }
        .tab-content.active { display: block; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }

        .container { max-width: 800px; margin: 0 auto; padding: 20px 16px; }

        /* カード: 角丸を12pxにしくっきりとしたドロップシャドウ */
        .card {
            background: var(--card-bg); border-radius: 16px; padding: 24px; margin-bottom: 20px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.04);
            border: 1px solid #e5e5ea;
        }

        .form-group { margin-bottom: 20px; }
        .form-group label { 
            display: block; font-size: 0.9rem; font-weight: 700; 
            color: var(--text-sub); margin-bottom: 8px; 
        }
        
        /* 入力欄: 押しやすさとフォーカス時の美しさ */
        input, select {
            width: 100%; min-height: 52px; padding: 12px 16px; font-size: 1.1rem; font-weight: 700;
            border: 2px solid var(--border); border-radius: 10px; background-color: #fafafa; color: var(--text-main);
            transition: all 0.2s ease; appearance: none; -webkit-appearance: none;
        }
        select { background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238e8e93' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e"); background-repeat: no-repeat; background-position: right 12px center; background-size: 16px; padding-right: 40px; }
        input:focus, select:focus { 
            outline: none; border-color: var(--seven-blue); background-color: #ffffff;
            box-shadow: 0 0 0 4px var(--focus-ring);
        }
        input[readonly] { background-color: #f2f2f7; color: var(--text-sub); border: 1px solid var(--border); box-shadow: none; }

        /* レイアウトグリッド */
        .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .grid-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; }
        .grid-date { display: grid; grid-template-columns: 1.6fr 1fr; gap: 16px; } /* 日付と曜日用の専用比率 */

        /* ボタン: 触り心地の良さ */
        .btn {
            width: 100%; min-height: 56px; font-size: 1.2rem; font-weight: 700; border-radius: 12px;
            border: none; cursor: pointer; display: flex; justify-content: center; align-items: center;
            transition: all 0.2s ease;
        }
        .btn-primary { background-color: var(--seven-red); color: white; box-shadow: 0 4px 12px rgba(238, 114, 0, 0.3); }
        .btn-success { background-color: var(--seven-green); color: white; box-shadow: 0 4px 12px rgba(20, 156, 64, 0.3); }
        .btn-outline { background-color: #ffffff; border: 2px solid var(--border); color: var(--text-main); }
        .btn:active { transform: scale(0.97); box-shadow: none; }

        .day-ratio-container { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 12px; scrollbar-width: none; }
        .day-ratio-container::-webkit-scrollbar { display: none; }
        .day-ratio-box { 
            flex: 1; min-width: 64px; text-align: center; background: #f2f2f7; 
            border-radius: 10px; padding: 8px 4px; border: 1px solid transparent; 
        }
        .day-ratio-box label { font-size: 0.9rem; font-weight: 800; margin-bottom: 4px; display: block; color:var(--text-sub);}
        .day-ratio-box select { min-height: 40px; padding: 4px; font-size: 1.15rem; border: none; background: transparent; text-align: center; color: var(--text-main); font-weight: 800;}
        .day-sat label { color: var(--seven-blue); }
        .day-sat { background: rgba(0, 161, 233, 0.05); border-color: rgba(0, 161, 233, 0.2); }
        .day-sun label { color: var(--seven-red); }
        .day-sun { background: rgba(238, 114, 0, 0.05); border-color: rgba(238, 114, 0, 0.2); }

        /* 結果バー */
        #stickyResultBar {
            position: fixed; bottom: 0; left: 0; right: 0; background: rgba(255, 255, 255, 0.95);
            backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
            border-top: 1px solid var(--border); padding: 16px 24px; padding-bottom: calc(16px + env(safe-area-inset-bottom));
            display: flex; justify-content: space-between; align-items: center;
            box-shadow: 0 -4px 20px rgba(0,0,0,0.08); transform: translateY(100%); transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1); z-index: 1000;
        }
        #stickyResultBar.show { transform: translateY(0); }
    </style>
</head>
<body>

    <!-- ヘッダーとタブ -->
    <div class="sticky-top-area">
        <div class="header">発注simulator<span>PRO</span></div>
        <div class="tabs" id="tabContainer" data-active-tab="simulator">
            <div class="tab-button active" data-tab="simulator">発注計算</div>
            <div class="tab-button" data-tab="learning">AI分析</div>
            <div class="tab-button" data-tab="events">イベント</div>
            <div class="tab-button" data-tab="all">一括確認</div>
            <div class="tab-button" data-tab="settings">設定</div>
        </div>
    </div>

    <div class="container">
        <!-- ================= シミュレータータブ ================= -->
        <div id="tab-simulator" class="tab-content active simulator-card">
            
            <div class="card" style="background-image: linear-gradient(to right bottom, #ffffff, #fffdfa); border: 2px solid rgba(238, 114, 0, 0.3);">
                <div style="font-weight:900; color:var(--seven-red); margin-bottom:16px; font-size: 1.05rem; display:flex; align-items:center;">
                    <span style="font-size:1.2rem; margin-right:4px;">🏪</span> 店舗とエリア設定
                </div>
                <div class="grid-2">
                    <div class="form-group" style="margin-bottom:0;"><label>店舗名</label><select id="storeNameSelect"></select></div>
                    <div class="form-group" style="margin-bottom:0;">
                        <label>天気エリア (気象庁)</label>
                        <select id="prefecture" style="margin-bottom: 8px;"></select>
                        <select id="cityArea"></select>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="grid-2">
                    <div class="form-group">
                        <label>発注分類</label>
                        <select id="categoryName" style="border: 2px solid var(--seven-red); font-size: 1.25rem; color: var(--seven-red); background-color: #fff9f2;">
                            <option value="">-- 選択 --</option>
                            <option value="おにぎり">おにぎり</option>
                            <option value="こだわりおにぎり">こだわりおにぎり</option>
                            <option value="弁当">弁当</option>
                            <option value="寿司">寿司</option>
                            <option value="チルド弁当">チルド弁当</option>
                            <option value="サンドイッチ">サンドイッチ</option>
                            <option value="ロール">ロール</option>
                            <option value="調理麺">調理麺</option>
                            <option value="カップ麺">カップ麺</option>
                            <option value="スパゲティパスタ">スパゲティパスタ</option>
                            <option value="グラタンドリア">グラタンドリア</option>
                            <option value="サラダ">サラダ</option>
                            <option value="カップデリ">カップデリ</option>
                            <option value="惣菜">惣菜</option>
                        </select>
                    </div>
                    <div class="form-group"><label>鮮度管理ロジック</label><input type="hidden" id="freshnessTime" value="0"><input type="text" id="freshnessDisplay" readonly value="選択してください"></div>
                </div>

                <div class="grid-2">
                    <div class="form-group"><label>平均販売数 (個)</label><input type="number" id="avgSales" inputmode="decimal"></div>
                    <div class="form-group"><label id="stockLabelText" style="color:var(--text-main);">現在庫</label><input type="number" id="currentStock" inputmode="numeric" style="border-color: var(--seven-blue); background-color: #f0f8ff;"></div>
                </div>
                
                <div class="grid-2" id="displayInputArea" style="display:none;"><div class="form-group"><label>最低陳列数</label><input type="number" id="minDisplayQty" inputmode="numeric" value="0"></div></div>

                <details style="margin-top: 8px; padding: 16px; background: #f9f9fb; border: 1px solid var(--border); border-radius: 12px; transition: all 0.3s;">
                    <summary style="cursor:pointer; font-weight:800; font-size:1rem; outline:none; color: var(--seven-blue);">▶ 詳細設定 (廃棄・欠品率など)</summary>
                    <div class="grid-2" style="margin-top: 20px;">
                        <div class="form-group"><label>上限販売数</label><input type="number" id="maxSales" inputmode="decimal"></div>
                        <div class="form-group"><label>下限販売数</label><input type="number" id="minSales" inputmode="decimal"></div>
                        <div class="form-group"><label>平均廃棄数</label><input type="number" id="avgWaste" inputmode="decimal"></div>
                        <div class="form-group"><label>平均欠品率 (%)</label><input type="number" id="avgShortageRate" inputmode="decimal"></div>
                    </div>
                </details>
            </div>

            <div class="card">
                <label style="font-size:1.05rem; font-weight:800; margin-bottom:16px; display:block; color:var(--text-main);">📅 曜日ごとの売上比率 <span style="font-size:0.85rem; color:var(--text-sub); font-weight:normal;">(1.0=平均)</span></label>
                <div class="day-ratio-container" id="dayRatioBoxes"></div>
                <div class="grid-2" style="margin-top:24px;">
                    <div class="form-group"><label>分類の勢い (手動)</label><input type="number" id="categoryCoeff" step="0.1" value="1.0" inputmode="decimal"></div>
                    <div class="form-group">
                        <label>AI学習補正 (自動)</label>
                        <div style="min-height:52px; border:2px solid transparent; border-radius:10px; background:#e5e5ea; display:flex; align-items:center; justify-content:center; font-size:1.25rem; font-weight:900; color: var(--text-main);">
                            × <span id="currentLearnedCoeffText" style="margin-left:4px;">1.00</span>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card" id="screenshotTargetArea">
                
                <!-- 【修正】日付と曜日の重なりを解消する専用グリッド -->
                <div class="grid-date">
                    <div class="form-group">
                        <label style="display:flex; justify-content:space-between; align-items:center;">
                            発注対象日 
                            <span id="calendarBadge" style="background:#fff0e6; color:var(--seven-red); padding:4px 8px; border-radius:6px; font-size:0.75rem; font-weight:800; display:none; border:1px solid rgba(238,114,0,0.2);"></span>
                        </label>
                        <input type="date" id="targetDateInput" style="font-weight:900; font-size: 1.2rem;">
                    </div>
                    <div class="form-group">
                        <label>曜日</label>
                        <select id="targetDay" style="font-weight:900; font-size: 1.1rem;">
                            <option value="sun">日曜日</option><option value="mon">月曜日</option><option value="tue">火曜日</option><option value="wed">水曜日</option><option value="thu">木曜日</option><option value="fri">金曜日</option><option value="sat">土曜日</option>
                        </select>
                    </div>
                </div>
                
                <div id="orderDeadlineText" style="font-size:0.95rem; color:var(--seven-red); font-weight:800; margin-top:-8px; margin-bottom:20px;"></div>

                <div class="grid-2" style="margin-bottom:20px;">
                    <button class="btn btn-outline" id="btn-weather-tmw" style="border-color: var(--seven-blue); color: var(--seven-blue);">🌤 明日の天気を取得</button>
                    <button class="btn btn-outline" id="btn-weather-dat" style="border-color: var(--seven-blue); color: var(--seven-blue);">🌦 明後日の天気を取得</button>
                </div>
                <div id="weather-display" style="display:none; text-align:center; padding:16px; font-weight:900; font-size:1.3rem; background:#f0f8ff; border-radius:12px; margin-bottom:20px; border: 2px solid rgba(0, 161, 233, 0.3); color: var(--seven-blue);"></div>

                <div class="grid-3">
                    <div class="form-group"><label>最高気温(℃)</label><input type="number" id="maxTemp" inputmode="decimal"></div>
                    <div class="form-group"><label>最低気温(℃)</label><input type="number" id="minTemp" inputmode="decimal"></div>
                    <div class="form-group"><label>降水確率(%)</label><input type="number" id="popRate" inputmode="decimal" value="0"></div>
                </div>

                <div class="grid-2">
                    <div class="form-group"><label>天候係数 (自動)</label><input type="hidden" id="weatherCoeff" value="1.0"><input type="text" id="weatherCoeffDisplay" readonly value="× 1.0" style="font-weight:900; color:var(--text-main);"></div>
                    <div class="form-group"><label>一時的な独自倍率</label><input type="number" id="customCoeff" step="0.1" value="1.0" inputmode="decimal"></div>
                </div>

                <!-- 計算結果エリア -->
                <div id="resultArea" style="display: none; margin-top:32px; background: linear-gradient(135deg, #fff9f2, #ffffff); border: 3px solid var(--seven-red); border-radius: 16px; padding: 24px; box-shadow: 0 8px 24px rgba(238,114,0,0.15);">
                    <div style="font-weight: 900; font-size: 1.6rem; border-bottom: 2px dashed rgba(238,114,0,0.3); padding-bottom: 12px; margin-bottom: 20px; color: var(--text-main);">
                        <span id="resCategory"></span>
                    </div>
                    <div class="grid-2" style="text-align: center; align-items: flex-end; margin-bottom: 20px;">
                        <div>
                            <div style="font-size:1rem; color:var(--text-sub); font-weight:800; margin-bottom:4px;">販売予測数</div>
                            <div style="font-size:2.2rem; font-weight:900; color:var(--text-main); line-height:1;"><span id="resAdjSales"></span> <span style="font-size:1.1rem;">個</span></div>
                        </div>
                        <div>
                            <div style="font-size:1.1rem; color:var(--seven-red); font-weight:900; margin-bottom:4px;">発注目安数</div>
                            <div style="font-size:4.2rem; font-weight:900; color:var(--seven-red); line-height:0.9;"><span id="resOrderQty"></span><span style="font-size:1.6rem; color:var(--text-main);"> 個</span></div>
                        </div>
                    </div>
                    <div style="font-size: 1.05rem; background: #ffffff; padding: 16px; border-radius: 12px; border: 1px solid #e5e5ea;">
                        基準 <span id="resDayRatio" style="font-weight:900;"></span> 倍 <span id="resShortageBoost" style="color:var(--seven-red); font-weight:800;"></span><br>
                        <span id="resMultipliers" style="font-size:0.9rem; color:var(--text-sub); display:block; margin-top:6px; font-weight: 700;"></span>
                        <div id="resEventMessage" style="color:var(--seven-green); font-weight:800; margin-top:12px; display:none; background:#e8f5e9; padding:8px; border-radius:6px;"></div>
                        <div id="resLearningMessage" style="font-weight:800; margin-top:8px; display:none;"></div>
                        <div id="resInputWarning" style="color:#d32f2f; font-weight:800; margin-top:8px; display:none; background:#fdecea; padding:8px; border-radius:6px; white-space:pre-line;"></div>
                        <div id="resTempMessage" style="color:var(--seven-blue); font-weight:800; margin-top:8px;"></div>
                    </div>
                </div>

                <!-- AI分析情報エリア -->
                <div id="aiProposalContainer" style="display:none; margin-top: 24px;"></div>
                <div id="aiDashboardContainer" style="margin-top: 24px;"></div>

                <button class="btn btn-primary" id="btn-calculate" style="margin-top: 32px; font-size: 1.4rem; padding: 16px 0;">計算する</button>
            </div>
        </div>

        <!-- ================= AI学習・分析タブ ================= -->
        <div id="tab-learning" class="tab-content">
            <div class="card">
                <div style="font-size: 1.3rem; font-weight: 900; border-bottom: 2px solid #e5e5ea; padding-bottom: 12px; margin-bottom: 20px;">🧠 実売データの学習</div>
                
                <div class="form-group">
                    <label>過去の予測履歴</label>
                    <select id="learnDateSelect"></select>
                </div>

                <div class="form-group">
                    <label>対象の分類</label>
                    <select id="learnCategorySelect">
                        <option value="おにぎり">おにぎり</option>
                        <option value="こだわりおにぎり">こだわりおにぎり</option>
                        <option value="弁当">弁当</option>
                        <option value="寿司">寿司</option>
                        <option value="チルド弁当">チルド弁当</option>
                        <option value="サンドイッチ">サンドイッチ</option>
                        <option value="ロール">ロール</option>
                        <option value="調理麺">調理麺</option>
                        <option value="カップ麺">カップ麺</option>
                        <option value="スパゲティパスタ">スパゲティパスタ</option>
                        <option value="グラタンドリア">グラタンドリア</option>
                        <option value="サラダ">サラダ</option>
                        <option value="カップデリ">カップデリ</option>
                        <option value="惣菜">惣菜</option>
                    </select>
                </div>
                
                <div class="grid-2">
                    <div class="form-group"><label>AI予測数</label><input type="number" id="fbPredicted" inputmode="decimal"></div>
                    <div class="form-group"><label>実際の納品数</label><input type="number" id="fbDelivered" inputmode="decimal"></div>
                </div>
                <div class="form-group" style="margin-top:12px;"><label style="color:var(--seven-red);">実際の販売数</label><input type="number" id="fbActual" inputmode="decimal" style="border: 2px solid var(--seven-red); background:#fff9f2;"></div>
                
                <button class="btn btn-primary" id="btn-learn" style="margin-top:16px;">AIに学習させる</button>
                <div id="learnSuccessMsg" style="display:none; color:var(--seven-green); font-weight:900; text-align:center; margin-top:20px; font-size:1.1rem;">✅ 学習が完了しました</div>
            </div>

            <div class="card">
                <label style="font-weight:900; font-size:1.1rem;">📈 直近の予測推移グラフ</label>
                <div style="height: 250px; width: 100%; margin-top:20px;"><canvas id="learningChart"></canvas></div>
                <button class="btn btn-outline" id="btn-reset-learning" style="margin-top:32px; color:#ff3b30; border-color:#ff3b30;">この分類の学習データをリセット</button>
            </div>
        </div>

        <!-- ================= イベントタブ ================= -->
        <div id="tab-events" class="tab-content">
            <div class="card">
                <div style="font-size: 1.3rem; font-weight: 900; border-bottom: 2px solid #e5e5ea; padding-bottom: 12px; margin-bottom: 20px;">🎁 新規イベント登録</div>
                <div class="form-group"><label>対象日付</label><input type="date" id="evDate"></div>
                <div class="form-group"><label>イベント名</label><input type="text" id="evName" placeholder="例: 近隣の運動会"></div>
                <div class="grid-2">
                    <div class="form-group"><label>対象分類</label><select id="evCategory"><option value="ALL">全分類</option><option value="おにぎり">おにぎり</option><option value="弁当">弁当</option><option value="調理麺">調理麺</option></select></div>
                    <div class="form-group"><label>補正倍率</label><input type="number" id="evCoeff" step="0.1" value="1.2" inputmode="decimal"></div>
                </div>
                <button class="btn btn-primary" id="btn-add-event" style="margin-top:16px;">登録する</button>
            </div>
            <div class="card">
                <div style="font-size: 1.1rem; font-weight: 900; margin-bottom: 16px; color:var(--text-sub);">登録済みのイベント</div>
                <div id="eventListContainer"></div>
            </div>
        </div>

        <!-- ================= 一括確認タブ ================= -->
        <div id="tab-all" class="tab-content">
            <div class="card">
                <button class="btn btn-success" id="btn-refresh-all" style="margin-bottom:20px; font-size:1.3rem; padding:16px 0;">全分類を一括計算</button>
                <button class="btn btn-outline" id="btn-share-image" style="margin-bottom:12px;">画像を保存・共有する</button>
                <div id="allResultsContainer" style="background:#ffffff; padding:20px; border-radius:12px; border:1px solid var(--border);"></div>
            </div>
        </div>

        <!-- ================= 設定タブ ================= -->
        <div id="tab-settings" class="tab-content">
            <div class="card">
                <div style="font-size: 1.3rem; font-weight: 900; margin-bottom: 16px;">⚙️ データ引き継ぎ・復元</div>
                <textarea id="backupCode" style="width:100%; height:120px; border:2px solid var(--border); border-radius:10px; padding:16px; margin-bottom:20px; font-family:monospace; font-size:1rem;"></textarea>
                <div class="grid-2">
                    <button class="btn btn-outline" id="btn-export">コードを作成</button>
                    <button class="btn btn-success" id="btn-import">データを復元</button>
                </div>
                <div class="grid-2" style="margin-top:12px;">
                    <button class="btn btn-outline" id="btn-export-file">ファイルに保存</button>
                    <button class="btn btn-outline" id="btn-import-file">ファイルから復元</button>
                </div>
                <input type="file" id="backupFileInput" accept=".json,application/json" style="display:none;">
                <div style="margin-top:12px;">
                    <button class="btn btn-outline" id="btn-copy-link">共有コードをコピー</button>
                </div>
            </div>
            <div class="card">
                <div style="font-size: 1.3rem; font-weight: 900; margin-bottom: 16px;">☁️ クラウド同期</div>
                <div class="form-group"><label>同期サーバーURL</label><input type="text" id="syncUrl" placeholder="https://xxxx.workers.dev"></div>
                <div class="form-group"><label>合言葉</label><input type="text" id="syncPass" placeholder="スタッフ共通の合言葉"></div>
                <div class="form-group"><label>あなたの名前（更新者表示用）</label><input type="text" id="syncName" placeholder="例：オーナー"></div>
                <button class="btn btn-success" id="btn-sync-save">設定を保存して同期</button>
                <div id="syncStatus" style="margin-top:12px; font-weight:700; color:var(--text-sub);">未設定です</div>
            </div>
            <div class="card">
                <button class="btn btn-outline" id="btn-force-update">アプリを最新版に更新</button>
            </div>
        </div>
    </div>

    <!-- スティッキー結果バー -->
    <div id="stickyResultBar">
        <div>
            <div style="font-size: 0.95rem; color: var(--text-sub); font-weight:800; margin-bottom:2px;">販売予測</div>
            <div style="font-size: 1.6rem; font-weight: 900; line-height:1;"><span id="stickyAdjSales"></span><span style="font-size:1rem; margin-left:2px;">個</span></div>
        </div>
        <div style="text-align: right;">
            <div style="font-size: 1rem; color: var(--seven-red); font-weight: 900; margin-bottom:2px;">発注目安数</div>
            <div style="font-size: 2.8rem; font-weight: 900; color: var(--seven-red); line-height:1;"><span id="stickyOrderQty"></span><span style="font-size:1.2rem; color:var(--text-main); margin-left:4px;">個</span></div>
        </div>
    </div>

    <script src="main.js"></script>
</body>
</html>
