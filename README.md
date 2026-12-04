# Mandate Market ローカル試作

小売店の仕入れエージェントが、店主の委任条件を満たす見積もりから最安値を選ぶ。委任の期限、USDC建ての上限、名前解決で得た販売者のアドレスを判定する。許可済みの販売者から上限超過の見積もりしか得られない場合は、店主の確認を待つ。

Node.jsで以下を実行する。追加パッケージは不要。

```powershell
node demo.mjs
node --test mandate.test.mjs
```

デモは固定の名前解決と価格を使い、48.50 USDCの許可、52.00 USDCの確認待ち、委任失効時の保留を表示する。ENSの名前解決、Hedera上の取引、Tachiへのデプロイは別途接続・検証する。金額は1 USDCを1,000,000とする整数で比較する。

## AI利用の記録

Codexが[企画の委任条件](../plan.md)をもとに、`mandate.mjs`の判定、`scenario.mjs`の固定データ、`demo.mjs`の出力、`mandate.test.mjs`のテストと、本READMEの初版を作成した。
