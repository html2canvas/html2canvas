import { Context } from '../../core/context';
import { IPropertyIdentValueDescriptor, PropertyDescriptorParsingType } from '../IPropertyDescriptor';

export const enum TEXT_DECORATION_SKIP_INK {
    AUTO = 0,
    NONE = 1,
    ALL = 2,
}

export const textDecorationSkipInk: IPropertyIdentValueDescriptor<TEXT_DECORATION_SKIP_INK> = {
    name: 'text-decoration-skip-ink',
    initialValue: 'auto',
    prefix: false,
    type: PropertyDescriptorParsingType.IDENT_VALUE,
    parse: (_context: Context, value: string): TEXT_DECORATION_SKIP_INK => {
        switch (value) {
            case 'none':
                return TEXT_DECORATION_SKIP_INK.NONE;
            case 'all':
                return TEXT_DECORATION_SKIP_INK.ALL;
            case 'auto':
            default:
                return TEXT_DECORATION_SKIP_INK.AUTO;
        }
    },
};
