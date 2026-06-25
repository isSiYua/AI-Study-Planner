import { randomUUID } from "crypto";
import type { LearningProject, Resource, StudyDay } from "@/lib/types";
import { makeChecklist } from "@/lib/db/queries";
import type { Locale } from "@/lib/i18n";

const officialDocs = "https://pytorch.org/tutorials/beginner/basics/intro.html";
const recipes = "https://pytorch.org/tutorials/recipes/recipes_index.html";
const examples = "https://github.com/pytorch/examples";
const hfDocs = "https://huggingface.co/docs/transformers/index";
const micrograd = "https://github.com/karpathy/micrograd";
const youtubeSearch = (query: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;

const outline = [
  ["Tensor basics", "Create tensors, inspect dtype/device, and run basic math."],
  ["Shape operations", "Become comfortable with reshape, view, squeeze, unsqueeze, and broadcasting."],
  ["Dataset and DataLoader", "Load sample data and understand batching/shuffling."],
  ["Linear regression", "Build a tiny regression model from tensors to loss."],
  ["Training loop practice", "Write the forward, loss, backward, step, zero_grad loop by hand."],
  ["Autograd and optimizer", "Explain gradients and use optimizers correctly."],
  ["Week 1 review", "Rebuild the minimal PyTorch training loop without looking."],
  ["Binary classification", "Train a simple binary classifier and interpret outputs."],
  ["Logits, sigmoid, accuracy", "Understand logits, sigmoid probabilities, thresholds, and accuracy."],
  ["MNIST MLP", "Train a multilayer perceptron on MNIST."],
  ["Hidden layers and experiments", "Change hidden sizes and activations, then compare results."],
  ["CrossEntropyLoss", "Use class logits and CrossEntropyLoss correctly."],
  ["FashionMNIST MLP", "Apply the same MLP workflow to FashionMNIST."],
  ["Week 2 review", "Summarize classification patterns and common mistakes."],
  ["CNN basics", "Understand convolution, channels, kernels, pooling, and feature maps."],
  ["Conv2d shape practice", "Predict Conv2d output shapes before running code."],
  ["CNN on MNIST/FashionMNIST", "Train a small CNN and compare it with the MLP."],
  ["Read official PyTorch MNIST example", "Read a real example and map each file section to the training loop."],
  ["Modify CNN architecture", "Change layers and measure whether the model improves."],
  ["Save/load model and inference", "Save weights and run inference from a loaded model."],
  ["Week 3 review", "Create a compact CNN study note and debug checklist."],
  ["Custom Dataset", "Write a custom Dataset and test DataLoader output."],
  ["Modular PyTorch project structure", "Split training code into dataset, model, train, and utils modules."],
  ["Backprop intuition with Karpathy micrograd", "Connect PyTorch autograd with a small scalar autodiff engine."],
  ["Mini attention implementation", "Implement scaled dot-product attention with tensors."],
  ["Hugging Face inference basics", "Run a pretrained Transformer pipeline locally."],
  ["Hugging Face text classification fine-tuning", "Fine-tune or dry-run a text classification workflow."],
  ["Final project and README", "Build a small end-to-end project and document how to run it."]
];

const outlineZh = [
  ["Tensor 基础", "创建 tensor，检查 dtype/device，并完成基础数学运算。"],
  ["Shape 操作", "熟悉 reshape、view、squeeze、unsqueeze 和 broadcasting。"],
  ["Dataset 和 DataLoader", "加载示例数据，理解 batching 和 shuffling。"],
  ["线性回归", "从 tensor 到 loss，搭建一个最小回归模型。"],
  ["训练循环练习", "手写 forward、loss、backward、step、zero_grad 的完整循环。"],
  ["Autograd 和 optimizer", "解释梯度是什么，并正确使用 optimizer。"],
  ["第 1 周复习", "不看答案，重建最小 PyTorch 训练闭环。"],
  ["二分类", "训练一个简单二分类器，并解释输出含义。"],
  ["Logits、sigmoid 和 accuracy", "理解 logits、sigmoid 概率、阈值和准确率。"],
  ["MNIST MLP", "在 MNIST 上训练一个多层感知机。"],
  ["隐藏层和实验", "改变 hidden size 和 activation，并比较结果。"],
  ["CrossEntropyLoss", "正确使用类别 logits 和 CrossEntropyLoss。"],
  ["FashionMNIST MLP", "把同样的 MLP 工作流应用到 FashionMNIST。"],
  ["第 2 周复习", "总结分类任务套路和常见错误。"],
  ["CNN 基础", "理解卷积、通道、kernel、pooling 和 feature map。"],
  ["Conv2d shape 练习", "运行代码前，先预测 Conv2d 输出 shape。"],
  ["MNIST/FashionMNIST CNN", "训练小 CNN，并和 MLP 对比。"],
  ["阅读官方 PyTorch MNIST 示例", "阅读真实示例，把每段代码映射到训练循环。"],
  ["修改 CNN 架构", "修改层结构，并观察模型是否变好。"],
  ["保存/加载模型和 inference", "保存权重，并从加载后的模型跑推理。"],
  ["第 3 周复习", "整理一份 CNN 学习笔记和 debug 清单。"],
  ["Custom Dataset", "写一个自定义 Dataset，并测试 DataLoader 输出。"],
  ["模块化 PyTorch 项目结构", "把训练代码拆成 dataset、model、train 和 utils。"],
  ["用 Karpathy micrograd 理解反向传播", "把 PyTorch autograd 和小型标量自动微分引擎联系起来。"],
  ["Mini attention 实现", "用 tensor 实现 scaled dot-product attention。"],
  ["Hugging Face inference 基础", "本地运行一个 pretrained Transformer pipeline。"],
  ["Hugging Face 文本分类 fine-tuning", "完成或 dry-run 一个文本分类微调流程。"],
  ["最终项目和 README", "做一个端到端小项目，并写清楚如何运行。"]
];

const detailSpecs = [
  { doc: "PyTorch Learn the Basics -> Tensors", api: ["torch.tensor", "torch.zeros", "torch.ones", "torch.rand", "Tensor.shape", "Tensor.dtype", "Tensor.device", "Tensor.to"], file: "day01_tensors.py", video: "PyTorch tensors beginner tutorial", code: "创建 a、b、c 三个 tensor；打印 shape/dtype/device；完成加减乘除、矩阵乘法、索引切片；把 CPU/GPU device 选择写成变量。" },
  { doc: "PyTorch Learn the Basics -> Tensors: Operations on Tensors", api: ["reshape", "view", "unsqueeze", "squeeze", "permute", "transpose", "torch.cat", "torch.stack", "broadcasting"], file: "day02_shapes.py", video: "PyTorch tensor shapes view reshape unsqueeze broadcasting", code: "从 [2,3,4] tensor 开始，写 10 个 shape 变换；每一步先注释预测 shape，再 print 验证；故意制造一次 shape mismatch 并解释错误。" },
  { doc: "PyTorch Learn the Basics -> Datasets & DataLoaders", api: ["torch.utils.data.Dataset", "DataLoader", "__len__", "__getitem__", "batch_size", "shuffle"], file: "day03_dataloader.py", video: "PyTorch Dataset DataLoader tutorial beginner", code: "加载 FashionMNIST；打印 dataset 长度、单个 sample 类型、一个 batch 的 X/y shape；改 batch_size=16/64 对比 batch 数量。" },
  { doc: "PyTorch Learn the Basics -> Build the Neural Network + Optimizing Model Parameters", api: ["nn.Linear", "nn.MSELoss", "torch.optim.SGD", "backward", "step", "zero_grad"], file: "day04_linear_regression.py", video: "PyTorch linear regression from scratch tutorial", code: "生成 y=3x+2+noise；用 nn.Linear(1,1) 拟合；每 20 epoch 打印 loss、weight、bias；最后画或打印预测对比。" },
  { doc: "PyTorch Learn the Basics -> Optimization Loop", api: ["model.train", "model.eval", "loss.backward", "optimizer.step", "optimizer.zero_grad", "with torch.no_grad"], file: "day05_training_loop.py", video: "PyTorch training loop explained", code: "把训练循环封装成 train_one_epoch(model, loader, loss_fn, optimizer)；写 evaluate(...)；在 toy dataset 上跑通 5 epoch。" },
  { doc: "PyTorch autograd tutorial + optimizer recipes", api: ["requires_grad", "grad", "grad_fn", "detach", "no_grad", "optim.SGD", "optim.Adam"], file: "day06_autograd_optimizer.py", video: "PyTorch autograd optimizer tutorial", code: "手算一个 y=(x*2+1)^2 的梯度，再用 autograd 验证；比较 SGD 和 Adam 在同一 toy problem 的 loss 下降。" },
  { doc: "复习 Week 1：Tensors、DataLoader、Linear、training loop", api: ["Tensor", "Dataset", "DataLoader", "nn.Linear", "loss_fn", "optimizer"], file: "week01_miniloop.py", video: "PyTorch full training loop beginner", code: "不看 Day 1-6 代码，重写一个最小训练闭环；只允许查 API 名称，不允许复制整段代码。" },
  { doc: "Binary classification with logits + BCEWithLogitsLoss", api: ["nn.Linear", "nn.BCEWithLogitsLoss", "torch.sigmoid", "Tensor.float", "accuracy"], file: "day08_binary_classification.py", video: "PyTorch binary classification BCEWithLogitsLoss", code: "用 sklearn make_moons 或手写二维点集；模型 Linear(2,1)；输出 logits；用 sigmoid>0.5 算 accuracy。" },
  { doc: "Logits/probabilities/thresholds concepts", api: ["logits", "sigmoid", "round", "eq", "mean", "item"], file: "day09_logits_accuracy.py", video: "logits sigmoid binary classification PyTorch", code: "固定一组 logits [-3,-1,0,1,3]；手动算 sigmoid 和 threshold；写 calculate_accuracy(y_true, logits)。" },
  { doc: "PyTorch Learn the Basics -> Build model + FashionMNIST pattern", api: ["nn.Flatten", "nn.Sequential", "nn.Linear", "nn.ReLU", "DataLoader"], file: "day10_mnist_mlp.py", video: "PyTorch MNIST MLP tutorial", code: "训练 MNIST/FashionMNIST MLP：Flatten -> Linear -> ReLU -> Linear；打印 batch shape、logits shape、loss。" },
  { doc: "Experiment with hidden layers and activations", api: ["nn.ReLU", "nn.Tanh", "nn.Dropout", "hidden_dim", "num_layers"], file: "day11_mlp_experiments.py", video: "PyTorch neural network hidden layers activation functions", code: "跑 3 组实验：hidden=32/128/256；activation=ReLU/Tanh；记录 train loss 和 test accuracy 表格。" },
  { doc: "CrossEntropyLoss expects raw class logits", api: ["nn.CrossEntropyLoss", "torch.argmax", "dim", "labels.long", "logits"], file: "day12_cross_entropy.py", video: "PyTorch CrossEntropyLoss explained logits softmax", code: "构造 shape [batch, classes] 的 logits；验证不要先 softmax；写 accuracy_from_logits(logits, y)。" },
  { doc: "FashionMNIST end-to-end classification", api: ["datasets.FashionMNIST", "transforms.ToTensor", "DataLoader", "nn.Sequential"], file: "day13_fashion_mnist_mlp.py", video: "PyTorch FashionMNIST classification tutorial", code: "训练 FashionMNIST MLP；保存每类 2 个预测样本；打印 confusion-like 错误案例列表。" },
  { doc: "复习 Week 2：classification、loss、metrics、experiments", api: ["BCEWithLogitsLoss", "CrossEntropyLoss", "sigmoid", "argmax", "accuracy"], file: "week02_classification_review.py", video: "PyTorch classification tutorial beginner", code: "重写一个分类训练脚本；在 README note 里解释二分类和多分类 loss 的区别。" },
  { doc: "CNN concepts: Conv2d, channels, kernel, pooling", api: ["nn.Conv2d", "nn.MaxPool2d", "nn.ReLU", "in_channels", "out_channels", "kernel_size"], file: "day15_cnn_basics.py", video: "PyTorch CNN tutorial Conv2d MaxPool2d", code: "创建 Conv2d(1,8,3)；输入 fake image [4,1,28,28]；逐层打印 shape；解释每个维度含义。" },
  { doc: "Conv2d output shape formula", api: ["padding", "stride", "kernel_size", "dilation", "Conv2d"], file: "day16_conv_shapes.py", video: "Conv2d output shape formula PyTorch", code: "写 conv2d_out_size(H,W,kernel,stride,padding)；预测 5 组 Conv2d 输出 shape，再用 PyTorch 验证。" },
  { doc: "CNN on MNIST/FashionMNIST", api: ["nn.Conv2d", "nn.Flatten", "nn.Linear", "CrossEntropyLoss"], file: "day17_cnn_train.py", video: "PyTorch CNN MNIST tutorial", code: "训练一个小 CNN：Conv-ReLU-Pool-Conv-ReLU-Pool-Linear；和 Day 13 MLP accuracy 对比。" },
  { doc: "Read pytorch/examples mnist/main.py", api: ["Net", "train", "test", "optimizer", "DataLoader", "F.nll_loss"], file: "day18_read_mnist_example_notes.md", video: "PyTorch official MNIST example explained", code: "不要先写新代码；逐段阅读 pytorch/examples/mnist/main.py，并写出每个函数负责什么。" },
  { doc: "Modify CNN architecture deliberately", api: ["channels", "kernel_size", "Dropout", "BatchNorm2d", "learning_rate"], file: "day19_modify_cnn.py", video: "PyTorch CNN improve architecture dropout batchnorm", code: "在 Day 17 CNN 上做 3 个改动：通道数、Dropout、learning rate；每次只改一个变量并记录结果。" },
  { doc: "Saving/loading models and inference", api: ["torch.save", "torch.load", "state_dict", "model.eval", "no_grad"], file: "day20_save_load_inference.py", video: "PyTorch save load model state_dict inference", code: "保存训练好的 state_dict；新建模型实例加载权重；写 predict_one(image_tensor) 返回类别和置信度。" },
  { doc: "复习 Week 3：CNN、shape、inference", api: ["Conv2d", "MaxPool2d", "Flatten", "state_dict", "eval"], file: "week03_cnn_review.py", video: "PyTorch CNN full project tutorial", code: "整理 CNN debug checklist：输入 shape、label dtype、loss、eval/no_grad、保存加载；重跑一个最小 CNN。" },
  { doc: "Custom Dataset tutorial", api: ["Dataset", "__init__", "__len__", "__getitem__", "os.listdir", "PIL.Image", "transform"], file: "day22_custom_dataset.py", video: "PyTorch custom Dataset tutorial", code: "写 ToyCSVDataset：从 CSV 读取 feature/label；实现 __len__/__getitem__；用 DataLoader 打印 batch。" },
  { doc: "Modular project structure", api: ["argparse", "train.py", "model.py", "dataset.py", "utils.py", "config"], file: "day23_modular_project/", video: "PyTorch project structure train.py model.py dataset.py", code: "创建文件夹：dataset.py、model.py、train.py、evaluate.py、utils.py；把之前训练脚本拆进去并保证 python train.py 能跑。" },
  { doc: "Karpathy micrograd README + micrograd/engine.py", api: ["Value", "__add__", "__mul__", "backward", "grad", "topological order"], file: "day24_micrograd_notes.py", video: "Karpathy micrograd explained backprop", code: "阅读 micrograd/engine.py；自己写 5 行 Value 运算并调用 backward；对比 PyTorch 的 x.requires_grad_()。" },
  { doc: "Attention: Q/K/V and scaled dot-product", api: ["torch.matmul", "transpose", "softmax", "masked_fill", "sqrt", "nn.Linear"], file: "day25_mini_attention.py", video: "scaled dot product attention PyTorch implementation", code: "实现 scaled_dot_product_attention(q,k,v,mask=None)；打印 attention weights shape；用 fake batch 验证输出。" },
  { doc: "Hugging Face Transformers pipeline docs", api: ["pipeline", "AutoTokenizer", "AutoModelForSequenceClassification", "from_pretrained"], file: "day26_hf_inference.py", video: "Hugging Face transformers pipeline tutorial", code: "运行 sentiment-analysis pipeline；打印 raw output；换 3 条输入句子；解释 label/score。" },
  { doc: "Hugging Face text classification training guide", api: ["datasets.load_dataset", "tokenizer", "Trainer", "TrainingArguments", "DataCollatorWithPadding"], file: "day27_hf_text_classification.py", video: "Hugging Face text classification fine tuning tutorial", code: "搭建 fine-tuning 脚本骨架；如果算力不够，跑 20 条样本 dry-run，重点理解数据流。" },
  { doc: "Final project packaging and README", api: ["requirements.txt", "README.md", "train.py", "predict.py", "checkpoints"], file: "final_project_pytorch/", video: "PyTorch end to end project tutorial", code: "选择 MNIST/FashionMNIST/自定义 CSV 之一，完成 train.py + predict.py + README；README 写清安装、训练、推理、结果。" }
];

function detailForDay(day: number) {
  return detailSpecs[day - 1] ?? detailSpecs[0];
}

function detailedSteps(day: number, title: string, locale: Locale) {
  const zh = locale === "zh";
  const spec = detailForDay(day);
  return zh ? [
    `0. 准备：新建文件或目录 \`${spec.file}\`；先不要复制答案，先按任务自己写第一版。`,
    `1. 阅读 45-60 分钟：按“阅读任务”指定的小节读，不需要读完整站；重点盯住今天这些 API：${spec.api.join("、")}。`,
    "2. 复述 15 分钟：合上网页，用自己的话写 5-8 行：这个概念解决什么问题、输入是什么、输出是什么、最容易错在哪里。",
    "3. 视频 30-45 分钟：打开资源区的视频搜索链接，优先看第一个完整教程；只看和今天主题相关的 part，不要刷完整个长视频。",
    `4. 代码 90-120 分钟：完成代码任务里的 \`${spec.file}\`，每写完一个小块就运行一次，必须打印 shape/loss/预测结果等可见信息。`,
    "5. 收尾 20 分钟：把报错、API、shape、结论写进 notes；回答自测问题；勾选 checklist。"
  ] : [
    `0. Setup: create \`${spec.file}\`; write your own first version before looking for full solutions.`,
    `1. Read for 45-60 minutes: use the reading tasks, and focus on these APIs: ${spec.api.join(", ")}.`,
    "2. Recall for 15 minutes: close the docs and write what problem the concept solves, inputs, outputs, and common mistakes.",
    "3. Video for 30-45 minutes: open the video resource link and watch only the part matching today's topic.",
    `4. Code for 90-120 minutes: complete \`${spec.file}\`, running after each small block and printing visible shapes/loss/predictions.`,
    "5. Wrap up for 20 minutes: record errors, APIs, shapes, conclusions, and answer the self-test questions."
  ];
}

function detailedReadingTasks(day: number, title: string, locale: Locale) {
  const zh = locale === "zh";
  const spec = detailForDay(day);
  return zh ? [
    `阅读 PyTorch 官方教程中这一块：${spec.doc}。不要泛泛浏览，边读边找今天 API 出现的位置。`,
    `今天必须掌握并写进 notes 的函数/API：${spec.api.join("、")}。每个 API 写 1 行：输入参数是什么、返回什么、今天代码里在哪里用。`,
    `打开官方文档或示例代码后，专门寻找和「${title}」有关的代码块；复制到 notes 里时不要整段复制，只摘函数名、关键参数和 shape。`,
    "写一个“我真的读懂了吗”小结：今天的输入数据 shape 是什么？label dtype 是什么？模型输出 shape 是什么？loss 期望的输入是什么？"
  ] : [
    `Read this exact PyTorch area: ${spec.doc}. Do not browse vaguely; locate today's APIs in the page.`,
    `APIs to capture in notes: ${spec.api.join(", ")}. For each API, write inputs, outputs, and where it appears in your code.`,
    `Find code blocks related to ${title}; do not paste full snippets into notes, only function names, key parameters, and shapes.`,
    "Write a comprehension check: input shape, label dtype, model output shape, and loss input expectations."
  ];
}

function detailedVideoTasks(day: number, locale: Locale) {
  const zh = locale === "zh";
  const spec = detailForDay(day);
  const url = youtubeSearch(spec.video);
  return zh ? [
    `视频链接：${url}`,
    `打开后优先看第一个完整教程视频；如果第一个明显不是教程，再看第二个。搜索关键词是「${spec.video}」。`,
    "观看范围：只看和今天主题相关的 part。建议节奏：前 10 分钟看概念，接下来 20-40 分钟看代码实现，后面实验/扩展部分可以跳过。",
    "观看方式：每出现一个代码块就暂停，自己在本地写一遍；不要只看不写。看完后在 notes 写 3 条：视频里哪个解释比文档更清楚、哪个 API 还不懂、哪个例子可以复现。"
  ] : [
    `Video link: ${url}`,
    `Open the first full tutorial result; if it is clearly not a tutorial, use the second result. Search query: "${spec.video}".`,
    "Watch only the part matching today's topic: concept first, implementation second, skip long experiment sections.",
    "Pause at every code block and reproduce it locally; write 3 notes after watching."
  ];
}

function codePrototype(day: number, locale: Locale) {
  const zh = locale === "zh";
  const spec = detailForDay(day);
  const common = `# ${spec.file}
import torch
from torch import nn

def main():
    torch.manual_seed(42)
    # TODO 1: create/load today's data
    # TODO 2: print input shapes and dtypes
    # TODO 3: build the smallest model/function for today's topic
    # TODO 4: run one forward pass and print output shape
    # TODO 5: if there is a loss, run backward/optimizer step

if __name__ == "__main__":
    main()`;

  const byDay: Record<number, string> = {
    1: `import torch

device = "cuda" if torch.cuda.is_available() else "cpu"
a = torch.tensor([[1, 2, 3], [4, 5, 6]], dtype=torch.float32, device=device)
b = torch.rand(2, 3, device=device)
print("a", a.shape, a.dtype, a.device)
print("b", b.shape, b.dtype, b.device)
print("add", a + b)
print("matmul", a @ b.T)
# TODO: indexing/slicing: print first row, second column, and a boolean mask`,
    3: `from torch.utils.data import DataLoader
from torchvision import datasets, transforms

dataset = datasets.FashionMNIST(root="data", train=True, download=True, transform=transforms.ToTensor())
loader = DataLoader(dataset, batch_size=32, shuffle=True)
images, labels = next(iter(loader))
print(len(dataset))
print(images.shape, images.dtype)  # [batch, channel, height, width]
print(labels.shape, labels.dtype)
# TODO: change batch_size to 16 and 64; record what changes`,
    4: `import torch
from torch import nn

x = torch.linspace(-2, 2, 100).unsqueeze(1)
y = 3 * x + 2 + 0.2 * torch.randn_like(x)
model = nn.Linear(1, 1)
loss_fn = nn.MSELoss()
optimizer = torch.optim.SGD(model.parameters(), lr=0.1)

for epoch in range(101):
    pred = model(x)
    loss = loss_fn(pred, y)
    optimizer.zero_grad()
    loss.backward()
    optimizer.step()
    if epoch % 20 == 0:
        print(epoch, loss.item(), model.weight.item(), model.bias.item())`,
    10: `from torch import nn

model = nn.Sequential(
    nn.Flatten(),
    nn.Linear(28 * 28, 128),
    nn.ReLU(),
    nn.Linear(128, 10),
)
# TODO: feed one FashionMNIST batch through model
# TODO: print images.shape, logits.shape, labels.shape
# TODO: train for 1 epoch using CrossEntropyLoss`,
    15: `import torch
from torch import nn

x = torch.randn(4, 1, 28, 28)
net = nn.Sequential(
    nn.Conv2d(1, 8, kernel_size=3, padding=1),
    nn.ReLU(),
    nn.MaxPool2d(2),
)
for layer in net:
    x = layer(x)
    print(layer.__class__.__name__, x.shape)
# TODO: explain every dimension in the final shape`,
    25: `import torch

def scaled_dot_product_attention(q, k, v, mask=None):
    d_k = q.shape[-1]
    scores = q @ k.transpose(-2, -1) / (d_k ** 0.5)
    if mask is not None:
        scores = scores.masked_fill(mask == 0, float("-inf"))
    weights = torch.softmax(scores, dim=-1)
    out = weights @ v
    return out, weights

q = torch.randn(2, 4, 8)
k = torch.randn(2, 4, 8)
v = torch.randn(2, 4, 8)
out, weights = scaled_dot_product_attention(q, k, v)
print(out.shape, weights.shape)`
  };

  const skeleton = byDay[day] ?? common;
  return zh ? `代码骨架（先按这个文件写，不要只复制运行）：\n\n${skeleton}` : `Code skeleton:\n\n${skeleton}`;
}

function detailedCodeTasks(day: number, title: string, locale: Locale) {
  const zh = locale === "zh";
  const spec = detailForDay(day);
  return zh ? [
    `创建文件：\`${spec.file}\`。目标：${spec.code}`,
    `必须用到/至少尝试这些 API：${spec.api.join("、")}。每用一个 API，在旁边写一行注释解释它的输入和输出。`,
    codePrototype(day, locale),
    "运行要求：至少运行 3 次。第一次跑通最小版本；第二次加 print(shape/dtype/loss)；第三次改一个参数并记录结果变化。",
    "提交物要求：把代码文件名、运行结果、遇到的报错、最终理解写进今天 notes。"
  ] : [
    `Create file: \`${spec.file}\`. Goal: ${spec.code}`,
    `Required APIs to try: ${spec.api.join(", ")}. Add a short comment beside each API.`,
    codePrototype(day, locale),
    "Run it at least 3 times: minimal version, debug-print version, one changed-parameter version.",
    "Deliver: file name, output, errors, and final understanding in notes."
  ];
}

function resourcesForDay(day: number, locale: Locale): Resource[] {
  const zh = locale === "zh";
  const spec = detailForDay(day);
  const base: Resource[] = [
    {
      id: randomUUID(),
      type: "webpage",
      title: zh ? "PyTorch 官方基础教程" : "PyTorch Learn the Basics",
      url: officialDocs,
      instruction: zh ? "只读和今天主题相关的部分；写 3 条自己的笔记。" : "Read only the section that matches today's topic; write 3 bullet notes.",
      estimatedMinutes: 35
    }
  ];

  base.push({
    id: randomUUID(),
    type: "video",
    title: zh ? `YouTube 搜索：${spec.video}` : `YouTube search: ${spec.video}`,
    url: youtubeSearch(spec.video),
    instruction: zh ? "打开后优先看第一个完整教程；只看和今天主题相关的 part，并边看边复现代码。" : "Open the first full tutorial result; watch only the part matching today's topic and reproduce code while watching.",
    estimatedMinutes: 40
  });

  if (day <= 23) {
    base.push({
      id: randomUUID(),
      type: "github",
      title: zh ? "PyTorch examples 代码仓库" : "PyTorch examples repository",
      url: examples,
      instruction: zh ? "先自己尝试写，再打开相关 example 文件对照。" : "Open relevant example files after trying your own version first.",
      estimatedMinutes: 25
    });
  }

  if (day === 24) {
    base.push({
      id: randomUUID(),
      type: "github",
      title: "Karpathy micrograd",
      url: micrograd,
      instruction: zh ? "阅读 README，并快速浏览 micrograd/engine.py。" : "Read README and skim micrograd/engine.py.",
      estimatedMinutes: 45
    });
  }

  if (day >= 26) {
    base.push({
      id: randomUUID(),
      type: "webpage",
      title: "Hugging Face Transformers docs",
      url: hfDocs,
      instruction: zh ? "阅读和今天任务相关的 pipeline 或 training 部分。" : "Read the pipeline or training section that matches today's task.",
      estimatedMinutes: 40
    });
  }

  if ([6, 20, 23].includes(day)) {
    base.push({
      id: randomUUID(),
      type: "webpage",
      title: zh ? "PyTorch recipes" : "PyTorch recipes",
      url: recipes,
      instruction: zh ? "把 recipes 当作 optimizer、保存模型或项目结构的参考。" : "Use recipes as a reference for optimizer, saving, or project structure details.",
      estimatedMinutes: 25
    });
  }

  return base;
}

export function buildPytorchDemoProject(input?: Partial<LearningProject> & { locale?: Locale }) {
  const locale = input?.locale || "en";
  const zh = locale === "zh";
  const selectedOutline = zh ? outlineZh : outline;
  const now = new Date().toISOString();
  const projectId = input?.id || randomUUID();
  const project: LearningProject = {
    id: projectId,
    title: input?.title || (zh ? "PyTorch 深度学习代码训练营" : "PyTorch Deep Learning Bootcamp"),
    topic: input?.topic || (zh ? "PyTorch 和深度学习代码" : "PyTorch and deep learning coding"),
    goal:
      input?.goal ||
      (zh ? "能够为了科研和找工作，读懂并独立编写 PyTorch 训练代码。" : "Become able to write and understand PyTorch training code for research and jobs."),
    currentLevel: input?.currentLevel || (zh ? "能看懂 Python，但还不能独立写 PyTorch。" : "Can read Python but cannot independently write PyTorch."),
    durationDays: 28,
    dailyAvailableHours: input?.dailyAvailableHours || 4,
    startDate: input?.startDate || new Date().toISOString().slice(0, 10),
    preference: input?.preference || (zh ? "平衡练习、代码、复习和科研/求职准备" : "balanced practice, code, review, and job/research readiness"),
    status: "active",
    templateKey: "pytorch-28-day",
    createdAt: now,
    updatedAt: now
  };

  const days: StudyDay[] = selectedOutline.map(([title, goal], index) => {
    const day = index + 1;
    const review = day % 7 === 0;
    return {
      id: randomUUID(),
      projectId,
      day,
      title: zh ? `第 ${day} 天：${title}` : `Day ${day}: ${title}`,
      goal,
      estimatedMinutes: project.dailyAvailableHours * 60,
      resources: resourcesForDay(day, locale),
      steps: review
        ? (zh ? [
            "回顾前 6 天的笔记，标出薄弱点。",
            "不复制答案，重建一个小例子。",
            "写一段短总结：你现在能识别哪些模式。",
            "选择一个 bug 或困惑，说明你如何定位和修复。"
          ] : [
            "Review notes from the previous six days and mark weak spots.",
            "Rebuild one small example without copying.",
            "Write a short summary of the patterns you now recognize.",
            "Choose one bug or confusion and explain how you fixed it."
          ])
        : detailedSteps(day, title, locale),
      codeTasks: review
        ? (zh ? [
            "创建一个复习脚本，组合本周最重要的概念。",
            "在代码注释里解释 tensor shape 和训练循环步骤。"
          ] : [
            "Create a single review script that combines the week's most important concepts.",
            "Add comments explaining tensor shapes and training-loop steps."
          ])
        : detailedCodeTasks(day, title, locale),
      readingTasks: detailedReadingTasks(day, title, locale),
      videoTasks: detailedVideoTasks(day, locale),
      checklist: makeChecklist(zh ? [
        "打开今天的资源",
        "至少跑通一个代码例子",
        "改动例子并观察结果",
        "用自己的话写笔记",
        "回答自测问题"
      ] : [
        "Opened today's resources",
        "Ran at least one code example",
        "Changed the example and observed the result",
        "Wrote notes in your own words",
        "Answered the self-test questions"
      ]),
      selfTestQuestions: zh ? [
        `「${title}」背后的核心概念是什么？`,
        "今天出现了哪些 tensor shape？为什么是这些 shape？",
        "你遇到或差点遇到什么错误？你会怎么 debug？",
        "如果给另一个初学者讲今天内容，你会怎么讲？"
      ] : [
        `What is the main concept behind ${title}?`,
        "Which tensor shapes appeared today, and why?",
        "What error did you hit or nearly hit, and how would you debug it?",
        "How would you explain today's idea to another beginner?"
      ],
      deliverables: review
        ? (zh ? [
            "一份本周复习笔记",
            "一个可运行的复习脚本",
            "3 个后续要复习的薄弱点"
          ] : [
            "One weekly review note",
            "One runnable review script",
            "A list of 3 weak spots for future review"
          ])
        : (zh ? [
            "一个可运行脚本或 notebook cell 组",
            "一份包含关键 API 的短笔记",
            "自测问题答案"
          ] : [
            "One runnable script or notebook cell group",
            "A short note with key API calls",
            "Answers to self-test questions"
          ]),
      notes: "",
      status: "not_started",
      createdAt: now,
      updatedAt: now
    };
  });

  return { project, days };
}
