import argparse
import json
import random
from pathlib import Path

import numpy as np
import tensorflow as tf
from keras import callbacks, layers, models
from PIL import Image

CLASSES = [
    'Pothole',
    'Garbage',
    'Water Leakage',
    'Drainage Problem',
    'Streetlight Problem',
    'Illegal Dumping',
    'Public Property Damage',
]
IMAGE_EXTENSIONS = {'.png', '.jpg', '.jpeg', '.webp'}
IMAGE_SIZE = (224, 224)
SPLITS = ('train', 'validation', 'test')
SPLIT_RATIOS = (0.7, 0.2, 0.1)


def resolve_category_dir(data_dir, category):
    """Find a category folder case-insensitively (allowing underscores for spaces)."""
    exact_path = Path(data_dir) / category
    if exact_path.is_dir():
        return exact_path
    target = category.lower().replace('_', ' ')
    if Path(data_dir).is_dir():
        for child in Path(data_dir).iterdir():
            if child.is_dir() and child.name.lower().replace('_', ' ') == target:
                return child
    return exact_path


def build_splits(data_dir, seed):
    randomizer = random.Random(seed)
    splits = {split: [] for split in SPLITS}
    counts = {split: {} for split in splits}
    insufficient = []

    for label, category in enumerate(CLASSES):
        category_dir = resolve_category_dir(data_dir, category)
        image_paths = (
            sorted(
                path for path in category_dir.iterdir()
                if path.is_file() and path.suffix.lower() in IMAGE_EXTENSIONS
            )
            if category_dir.is_dir()
            else []
        )

        if len(image_paths) < 10:
            insufficient.append(f'{category} ({len(image_paths)} images; need at least 10)')
            continue

        randomizer.shuffle(image_paths)
        split_sizes = [int(len(image_paths) * ratio) for ratio in SPLIT_RATIOS]
        remainder_order = sorted(
            range(len(SPLITS)),
            key=lambda index: len(image_paths) * SPLIT_RATIOS[index] - split_sizes[index],
            reverse=True,
        )
        for index in remainder_order[:len(image_paths) - sum(split_sizes)]:
            split_sizes[index] += 1

        train_end = split_sizes[0]
        validation_end = train_end + split_sizes[1]
        category_splits = {
            'train': image_paths[:train_end],
            'validation': image_paths[train_end:validation_end],
            'test': image_paths[validation_end:],
        }

        for split, paths in category_splits.items():
            splits[split].extend((str(path), label) for path in paths)
            counts[split][category] = len(paths)

    if insufficient:
        raise ValueError(
            'Add at least 10 correctly labelled images to each category folder. '
            'Missing or too small: ' + ', '.join(insufficient)
        )

    return splits, counts


def compute_class_weights(train_counts):
    total = sum(train_counts.values())
    num_classes = len(CLASSES)
    return {
        index: float(total / (num_classes * max(1, train_counts[category])))
        for index, category in enumerate(CLASSES)
    }


def compute_evaluation_details(y_true, y_pred):
    num_classes = len(CLASSES)
    matrix = np.zeros((num_classes, num_classes), dtype=int)
    for actual, predicted in zip(y_true, y_pred):
        matrix[actual, predicted] += 1

    per_class = {}
    for index, category in enumerate(CLASSES):
        true_positive = int(matrix[index, index])
        predicted_total = int(matrix[:, index].sum())
        actual_total = int(matrix[index, :].sum())
        precision = true_positive / predicted_total if predicted_total else 0.0
        recall = true_positive / actual_total if actual_total else 0.0
        per_class[category] = {
            'precision': round(float(precision), 4),
            'recall': round(float(recall), 4),
            'support': actual_total,
        }

    return matrix.tolist(), per_class


def make_dataset(samples, batch_size, seed, shuffle):
    def load_images():
        for image_path, label in samples:
            with Image.open(image_path) as source:
                image = source.convert('RGB').resize(IMAGE_SIZE)
                yield np.asarray(image, dtype=np.float32), np.int32(label)

    dataset = tf.data.Dataset.from_generator(
        load_images,
        output_signature=(
            tf.TensorSpec(shape=(*IMAGE_SIZE, 3), dtype=tf.float32),
            tf.TensorSpec(shape=(), dtype=tf.int32),
        ),
    )
    if shuffle:
        dataset = dataset.shuffle(
            buffer_size=len(samples),
            seed=seed,
            reshuffle_each_iteration=True,
        )
    return dataset.batch(batch_size).prefetch(tf.data.AUTOTUNE)


def create_model(arch='mobilenetv2'):
    if arch == 'custom':
        model = models.Sequential([
            layers.Input((*IMAGE_SIZE, 3)),
            layers.Rescaling(1.0 / 255),
            layers.RandomFlip('horizontal'),
            layers.Conv2D(32, 3, activation='relu'),
            layers.MaxPooling2D(),
            layers.Conv2D(64, 3, activation='relu'),
            layers.MaxPooling2D(),
            layers.Conv2D(128, 3, activation='relu'),
            layers.GlobalAveragePooling2D(),
            layers.Dropout(0.3),
            layers.Dense(128, activation='relu'),
            layers.Dense(len(CLASSES), activation='softmax'),
        ])
    else:
        base = tf.keras.applications.MobileNetV2(
            input_shape=(*IMAGE_SIZE, 3),
            include_top=False,
            weights='imagenet',
        )
        base.trainable = False
        inputs = layers.Input((*IMAGE_SIZE, 3))
        x = layers.RandomFlip('horizontal')(inputs)
        x = layers.RandomRotation(0.08)(x)
        x = layers.RandomZoom(0.1)(x)
        # MobileNetV2 expects inputs in [-1, 1]; keeping this inside the model
        # lets backend/ai_service.py and predict.py pass [0, 255] float32 pixels.
        x = layers.Rescaling(1.0 / 127.5, offset=-1.0)(x)
        x = base(x, training=False)
        x = layers.GlobalAveragePooling2D()(x)
        x = layers.Dropout(0.35)(x)
        x = layers.Dense(128, activation='relu')(x)
        x = layers.Dropout(0.25)(x)
        outputs = layers.Dense(len(CLASSES), activation='softmax')(x)
        model = models.Model(inputs, outputs)

    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-3),
        loss='sparse_categorical_crossentropy',
        metrics=['accuracy'],
    )
    return model


def main():
    parser = argparse.ArgumentParser(
        description='Train and evaluate CivicPulse image classification on labelled images.'
    )
    parser.add_argument('--data_dir', default='dataset')
    parser.add_argument('--epochs', type=int, default=15)
    parser.add_argument('--batch_size', type=int, default=16)
    parser.add_argument('--seed', type=int, default=42)
    parser.add_argument('--arch', choices=('mobilenetv2', 'custom'), default='mobilenetv2')
    args = parser.parse_args()

    if args.epochs < 1 or args.batch_size < 1:
        parser.error('--epochs and --batch_size must be greater than zero')

    splits, counts = build_splits(Path(args.data_dir).resolve(), args.seed)
    tf.keras.utils.set_random_seed(args.seed)

    train = make_dataset(splits['train'], args.batch_size, args.seed, shuffle=True)
    validation = make_dataset(splits['validation'], args.batch_size, args.seed, shuffle=False)
    test = make_dataset(splits['test'], args.batch_size, args.seed, shuffle=False)

    class_weight = compute_class_weights(counts['train'])
    early_stop = callbacks.EarlyStopping(
        monitor='val_loss',
        patience=5,
        restore_best_weights=True,
    )

    model = create_model(args.arch)
    model.fit(
        train,
        validation_data=validation,
        epochs=args.epochs,
        class_weight=class_weight,
        callbacks=[early_stop],
    )
    test_metrics = model.evaluate(test, verbose=2, return_dict=True)

    y_true = [label for _, label in splits['test']]
    probabilities = model.predict(test, verbose=0)
    y_pred = np.argmax(probabilities, axis=1).tolist()
    confusion_matrix, per_class_metrics = compute_evaluation_details(y_true, y_pred)

    output_dir = Path(__file__).parent / 'saved_model'
    output_dir.mkdir(parents=True, exist_ok=True)
    model.save(output_dir / 'civic_cnn.keras')
    with (output_dir / 'class_names.json').open('w', encoding='utf-8') as file:
        json.dump(CLASSES, file)
    with (output_dir / 'evaluation.json').open('w', encoding='utf-8') as file:
        json.dump(
            {
                'seed': args.seed,
                'split_ratios': {'train': 0.7, 'validation': 0.2, 'test': 0.1},
                'image_counts': counts,
                'class_weight': {CLASSES[i]: round(w, 4) for i, w in class_weight.items()},
                'test_metrics': {name: float(value) for name, value in test_metrics.items()},
                'per_class_metrics': per_class_metrics,
                'confusion_matrix': confusion_matrix,
            },
            file,
            indent=2,
        )

    print('Saved model, class labels, and held-out test results to:', output_dir)


if __name__ == '__main__':
    main()
