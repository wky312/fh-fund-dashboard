# -*- coding: utf-8 -*-
"""複合投資法影片配音產生器（微軟「雲哲」台灣男聲，免帳號）
用法（Windows）：
  1. 安裝 Python（https://www.python.org/downloads/ ，安裝時勾選 Add python.exe to PATH）
  2. 開「命令提示字元」，輸入：  pip install edge-tts
  3. 切到這個檔案所在的資料夾，輸入：  python make_voice.py
  4. 完成後會出現 fh_voice.zip，把它上傳回 Claude 對話即可
"""
import asyncio, zipfile, os
import edge_tts

VOICE = "zh-TW-YunJheNeural"   # 雲哲：台灣腔男聲
RATE = "-4%"                    # 語速（-10% 較慢、+0% 正常）
LINES = [
    [
        "s1_0",
        "手上有一筆錢，放定存，好像越放越薄；"
    ],
    [
        "s1_1",
        "一次全部投進市場，又怕剛好買在最高點。"
    ],
    [
        "s1_2",
        "你是不是也卡在這裡？"
    ],
    [
        "s2_0",
        "今天介紹一個方法，不用猜高低點，也不用天天盯盤，"
    ],
    [
        "s2_1",
        "叫做「複合投資法」。"
    ],
    [
        "s3_0",
        "它的做法很簡單。"
    ],
    [
        "s3_1",
        "先把這筆錢，單筆放進比較穩健的「母基金」，"
    ],
    [
        "s3_2",
        "像一座水庫，穩穩蓄水、慢慢累積。"
    ],
    [
        "s3_3",
        "接著每個月，固定從水庫放一點水，"
    ],
    [
        "s3_4",
        "轉進成長潛力較高的「子基金」，就像灌溉田地。"
    ],
    [
        "s4_0",
        "市場下跌的時候怎麼辦？"
    ],
    [
        "s4_1",
        "同樣的金額，反而買到更多單位，平均成本自然降低。"
    ],
    [
        "s4_2",
        "選擇加強型，當淨值低於平均成本，還會自動加碼轉入兩倍，"
    ],
    [
        "s4_3",
        "把下跌變成分批布局的機會。"
    ],
    [
        "s5_0",
        "等到子基金漲到你設定的停利點，例如賺百分之十五，"
    ],
    [
        "s5_1",
        "系統就自動獲利了結，把資金轉回母基金，"
    ],
    [
        "s5_2",
        "再重新開始下一輪。"
    ],
    [
        "s5_3",
        "什麼時候該賣，交給紀律來決定。"
    ],
    [
        "s6_0",
        "所以，複合投資法同時做到三件事："
    ],
    [
        "s6_1",
        "大部分的資金，在穩健的地方等待；"
    ],
    [
        "s6_2",
        "進攻的部分分批進場，不怕買在高點；"
    ],
    [
        "s6_3",
        "賺到的獲利一次次落袋，再繼續滾動。"
    ],
    [
        "s7_0",
        "不論你是想讓手上的資金長大，"
    ],
    [
        "s7_1",
        "還是為十年、二十年後的退休生活做準備，"
    ],
    [
        "s7_2",
        "讓時間和紀律為你工作，就是最輕鬆的方式。"
    ],
    [
        "s8_0",
        "想知道你的資金用複合投資法會怎麼走？"
    ],
    [
        "s8_1",
        "歡迎到網站上試算看看，"
    ],
    [
        "s8_2",
        "或直接和我們聊聊，為你規劃最適合的組合。"
    ],
    [
        "s9_0",
        "基金投資有賺有賠，申購前請詳閱公開說明書。"
    ]
]

async def main():
    os.makedirs("fh_voice", exist_ok=True)
    for name, text in LINES:
        path = os.path.join("fh_voice", name + ".mp3")
        for attempt in range(3):
            try:
                await edge_tts.Communicate(text, VOICE, rate=RATE).save(path)
                break
            except Exception as e:
                print("重試", name, e)
                await asyncio.sleep(2)
        print("完成", name, text)
    with zipfile.ZipFile("fh_voice.zip", "w") as z:
        for name, _ in LINES:
            z.write(os.path.join("fh_voice", name + ".mp3"), name + ".mp3")
    print("\n全部完成！請把 fh_voice.zip 上傳回 Claude。")

asyncio.run(main())
