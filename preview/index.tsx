import { Button, Container, Drawer, Icon, PageNav, Row, Col } from 'idea-react';
import { configure, observable } from 'mobx';
import { observer } from 'mobx-react';
import { Component } from 'react';
import { createRoot } from 'react-dom/client';

import { OpenReactMap, TileLayer } from '../source';
import { Section } from './Section';

configure({ enforceActions: 'never' });

@observer
export class App extends Component {
    @observable
    accessor mapAddressName = '成都市';

    @observable
    accessor menuOpen = false;

    renderContent() {
        const { mapAddressName } = this;

        return (
            <div className="d-flex flex-column gap-6">
                <h1 id="top">Open Map examples</h1>

                <Section title="Basic">
                    <OpenReactMap center={[34.32, 108.55]} zoom={4} />
                </Section>

                <Section title="Display Address">
                    <OpenReactMap zoom={10} title="天府之国" address="成都市" />
                </Section>

                <Section title="Pick Address">
                    <OpenReactMap
                        center={[30.66, 104.06]}
                        zoom={10}
                        address={mapAddressName}
                        onChange={({ address }) =>
                            (this.mapAddressName = address)
                        }
                    />
                </Section>

                <Section title="China Tile">
                    <OpenReactMap
                        center={[34.32, 108.55]}
                        zoom={4}
                        address={mapAddressName}
                        renderTileLayer={() => <TileLayer vendor="GaoDe" />}
                        onChange={({ address }) =>
                            (this.mapAddressName = address)
                        }
                    />
                </Section>
            </div>
        );
    }

    renderMenu() {
        return (
            <Drawer
                title="Navigation"
                placement="start"
                responsive="md"
                open={this.menuOpen}
                onDismiss={() => (this.menuOpen = false)}
            >
                <PageNav onClick={() => (this.menuOpen = false)} />
            </Drawer>
        );
    }

    render() {
        return (
            <div className="bg-light">
                <Container fluid="md" className="pb-3 md:py-5">
                    <Row className="g-4">
                        <Col
                            xs={12}
                            md={3}
                            className="md:sticky-top md:align-self-start"
                        >
                            {this.renderMenu()}
                        </Col>
                        <Col xs={12} md={9}>
                            <Button
                                className="md:d-none mb-3"
                                aria-label="Open navigation"
                                variant="solid"
                                theme="primary"
                                onClick={() => (this.menuOpen = true)}
                            >
                                <Icon name="list" />
                            </Button>
                            {this.renderContent()}
                        </Col>
                    </Row>
                </Container>
            </div>
        );
    }
}

createRoot(document.querySelector('main')!).render(<App />);
