# 隔离后端验收运行器

从维护源码启动，`--repo` 可指向固定源码快照，`--evidence` 指向证据根目录：

```sh
python3 scripts/acceptance/backend/run.py \
  --repo "$ACCEPTANCE_CHECKOUT" \
  --evidence docs/acceptance-runs/2026-12-05/backend \
  --label semantic-import-fixed \
  -- tests/test_semantics_imports.py -k contract_import -v
```

每次使用新 label，已存在目录会拒绝覆盖。运行器创建专属临时目录和元库，使用目标仓库已有 venv；不读取 `.env`、密钥文件或开发库，不安装依赖。所有真实网络连接被拒绝，MockTransport 与 ASGI 不受影响。若未来测试需要实际本地服务，应先明确只允许测试自建端口的具体范围，本运行器目前没有放行开关。

guard 在应用显式导入配置模块时才屏蔽 dotenv，保持纯语义导入检查的原有要求。子进程即使覆盖 PYTHONPATH 也会保留屏障。探针验证惰性配置、dotenv拒绝、库路径拒绝与网络拒绝。

每次记录 command、退出码、原始日志、JUnit、精确nodeid阶段结果、导入文件hash、运行前后产品hash与心跳，不打印环境凭据。pytest退出码1只表示测试失败，具体产品/工具分类需核对失败证据。默认总超时3600秒，可用`--timeout`调整；超时先保存本pytest栈，再中断其自身进程，必要时终止本次进程组。不会操作其它运行进程。临时数据库与旧证据保留，供复现核查。
