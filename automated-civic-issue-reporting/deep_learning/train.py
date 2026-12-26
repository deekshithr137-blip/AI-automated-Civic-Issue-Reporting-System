import argparse
import json
import random
from pathlib import Path

import numpy as np
import tensorflow as tf
from PIL import Image
from keras import layers, models

CLASSES = ['Pothole', 'Garbage', 'Water Leakage', 'Drainage Problem', 'Streetlight Problem']
IMAGE_EXTENSIONS = {'.png', '.jpg', '.jpeg', '.webp'}
IMAGE_SIZE = (224, 224)
SPLITS = ('train', 'validation', 'test')
SPLIT_RATIOS = (0.7, 0.2, 0.1)


def build_splits(data_dir, seed):
    randomizer = random.Random(seed)
    splits = {split: [] for split in SPLITS}
    counts = {split: {} for split in splits}
    insufficient = []

    for label, category in enumerate(CLASSES):
        category_dir = Path(data_dir) / category
        image_paths = sorted(
            path for path in category_dir.iterdir()
            if category_dir.is_dir()
            and path.is_file()
            and path.suffix.lower() in IMAGE_EXTENSIONS
        ) if category_dir.is_dir() else []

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


def create_model():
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
    model.compile(
        optimizer='adam',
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
    parser.add_argument('--batch_size', type=int, default=32)
    parser.add_argument('--seed', type=int, default=42)
    args = parser.parse_args()

    if args.epochs < 1 or args.batch_size < 1:
        parser.error('--epochs and --batch_size must be greater than zero')

    splits, counts = build_splits(Path(args.data_dir).resolve(), args.seed)
    tf.keras.utils.set_random_seed(args.seed)

    train = make_dataset(splits['train'], args.batch_size, args.seed, shuffle=True)
    validation = make_dataset(splits['validation'], args.batch_size, args.seed, shuffle=False)
    test = make_dataset(splits['test'], args.batch_size, args.seed, shuffle=False)

    model = create_model()
    model.fit(train, validation_data=validation, epochs=args.epochs)
    test_metrics = model.evaluate(test, verbose=2, return_dict=True)

    output_dir = Path(__file__).parent / 'saved_model'
    output_dir.mkdir(parents=True, exist_ok=True)
    model.save(output_dir / 'civic_cnn.keras')
    with (output_dir / 'class_names.json').open('w', encoding='utf-8') as file:
        json.dump(CLASSES, file)
    with (output_dir / 'evaluation.json').open('w', encoding='utf-8') as file:
        json.dump({
            'seed': args.seed,
            'split_ratios': {'train': 0.7, 'validation': 0.2, 'test': 0.1},
            'image_counts': counts,
            'test_metrics': {name: float(value) for name, value in test_metrics.items()},
        }, file, indent=2)

    print('Saved model, class labels, and held-out test results to:', output_dir)


if __name__ == '__main__':
    main()
