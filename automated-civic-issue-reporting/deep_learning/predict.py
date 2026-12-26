import argparse
import json
from pathlib import Path

import numpy as np
from keras.models import load_model
from PIL import Image

IMAGE_SIZE = (224, 224)


def main():
    parser = argparse.ArgumentParser(
        description='Predict a civic issue category from an image using a trained CNN model.'
    )
    parser.add_argument('model', help='Path to the saved .keras model file')
    parser.add_argument('image', help='Path to the image file to classify')
    parser.add_argument(
        '--labels',
        default=None,
        help='Optional path to class_names.json (defaults to the model directory)',
    )
    args = parser.parse_args()

    model_path = Path(args.model)
    labels_path = Path(args.labels) if args.labels else model_path.parent / 'class_names.json'

    with labels_path.open(encoding='utf-8') as file:
        class_names = json.load(file)

    # The model saved by train.py already includes layers.Rescaling(1.0 / 255),
    # so pass float32 pixel values in [0, 255] without dividing by 255 again.
    with Image.open(args.image) as source:
        pixels = np.asarray(source.convert('RGB').resize(IMAGE_SIZE), dtype=np.float32)

    model = load_model(model_path, compile=False)
    probabilities = model.predict(pixels[None, ...], verbose=0)[0]
    if probabilities.ndim != 1 or len(probabilities) != len(class_names):
        raise ValueError('The model output shape does not match class_names.json.')

    best_index = int(np.argmax(probabilities))
    print(class_names[best_index], float(probabilities[best_index]))


if __name__ == '__main__':
    main()
